import { error, json, uuid } from './http.js';

/**
 * Permanently remove a course and its dependent course-owned data.
 * Student/user accounts are not roots of this cascade and are never deleted.
 */
export async function permanentlyDeleteCourse(db, courseId, actorId) {
  const course = await db.prepare('SELECT id,title,status FROM courses WHERE id=?').bind(courseId).first();
  if (!course) return { response: error('Course not found.', 404) };

  const catalog = (await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all()).results || [];
  const tables = catalog.map(row => String(row.name)).filter(name => !['users','user_profiles','sqlite_sequence'].includes(name));
  const tableSet = new Set(tables);
  const infoCache = new Map();
  const infoFor = async (table) => {
    if (!tableSet.has(table)) return { columns:new Set(), primary:'id' };
    if (!infoCache.has(table)) {
      const result = await db.prepare('PRAGMA table_info("' + table.replace(/"/g,'""') + '")').all();
      const rows = result.results || [];
      infoCache.set(table, {
        columns:new Set(rows.map(row=>String(row.name))),
        primary:String(rows.find(row=>Number(row.pk)===1)?.name || 'id')
      });
    }
    return infoCache.get(table);
  };

  const scopes = new Map();
  const depths = new Map();
  const addScope = (table, expression, depth) => {
    if (!tableSet.has(table) || !expression || ['users','user_profiles'].includes(table)) return false;
    if (scopes.has(table)) {
      const nextDepth=Math.min(tables.length,depth);
      if(nextDepth>(depths.get(table)||0)){depths.set(table,nextDepth);return true;}
      return false;
    }
    scopes.set(table, expression);
    depths.set(table, Math.min(tables.length,depth));
    return true;
  };

  addScope('courses','id=?',0);
  for (const table of tables) {
    const {columns}=await infoFor(table);
    if (table !== 'courses' && columns.has('course_id')) addScope(table,'course_id=?',1);
    if (columns.has('module_id') && table !== 'course_modules') addScope(table,'module_id IN (SELECT id FROM course_modules WHERE course_id=?)',2);
  }
  addScope('course_modules','course_id=?',1);

  // Follow actual deployed foreign keys, so optional and legacy child tables are
  // included without assuming every deployment has exactly the same schema.
  const relations=[];
  for (const child of tables) {
    const result=await db.prepare('PRAGMA foreign_key_list("'+child.replace(/"/g,'""')+'")').all();
    for (const fk of result.results||[]) {
      const parent=String(fk.table||''), childColumn=String(fk.from||''), parentColumn=String(fk.to||'id');
      if (tableSet.has(parent) && child!==parent && childColumn && parentColumn) relations.push({child,parent,childColumn,parentColumn});
    }
  }
  for(let pass=0;pass<tables.length;pass++){
    let changed=false;
    for(const relation of relations){
      const parentScope=scopes.get(relation.parent);
      if(!parentScope)continue;
      const parentDepth=depths.get(relation.parent)||0;
      const expression='"'+relation.childColumn.replace(/"/g,'""')+'" IN (SELECT "'+relation.parentColumn.replace(/"/g,'""')+'" FROM "'+relation.parent.replace(/"/g,'""')+'" WHERE ('+parentScope+'))';
      if(addScope(relation.child,expression,parentDepth+1))changed=true;
    }
    if(!changed)break;
  }

  const summary={};
  const bindCourse=(where)=>Array(where.split('?').length-1).fill(courseId);
  for(const [table,where] of scopes.entries()){
    const count=await db.prepare('SELECT COUNT(*) AS n FROM "'+table.replace(/"/g,'""')+'" WHERE ('+where+')').bind(...bindCourse(where)).first();
    summary[table]=Number(count?.n||0);
  }
  const ordered=[...scopes.keys()].filter(table=>table!=='courses').sort((a,b)=>(depths.get(b)||0)-(depths.get(a)||0));
  const statements=[];
  for(const table of ordered){
    const where=scopes.get(table);
    statements.push(db.prepare('DELETE FROM "'+table.replace(/"/g,'""')+'" WHERE ('+where+')').bind(...bindCourse(where)));
  }
  statements.push(db.prepare('DELETE FROM courses WHERE id=?').bind(courseId));
  statements.push(db.prepare('INSERT INTO audit_logs(id,actor_id,action,entity_type,entity_id) VALUES(?,?,?,?,?)')
    .bind(uuid(),actorId,'course_permanently_deleted_with_dependents','course',JSON.stringify({courseId,title:course.title,deletedRecords:summary})));
  await db.batch(statements);
  return { result:json({id:courseId,title:course.title,deleted:true,deletedRecords:summary,deletedTotal:Object.entries(summary).reduce((sum,[table,n])=>sum+(table==='courses'?0:n),0),message:'Course and its linked course-owned records were permanently deleted. Student accounts and unrelated courses were preserved.'}) };
}
