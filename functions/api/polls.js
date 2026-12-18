import { getSession } from '../_shared/auth.js';
import { getCustomerSession } from '../_shared/customer-auth.js';
import { sendBrandedEmail } from '../_shared/notifications.js';
import { error, isSameOrigin, json, readJson, safeString, uuid } from '../_shared/http.js';

const STAFF_ROLES = ['admin','principal','tutor','finance','admissions'];
const parse = value => { try { const v=JSON.parse(value||'[]'); return Array.isArray(v)?v:[]; } catch { return []; } };
const parseObject = value => { try { const v=JSON.parse(value||'{}'); return v&&typeof v==='object'&&!Array.isArray(v)?v:{}; } catch { return {}; } };
const cookieValue = (request,name) => (request.headers.get('Cookie')||'').split(';').map(v=>v.trim()).find(v=>v.startsWith(name+'='))?.slice(name.length+1)||'';
const guestCookieName = '__Host-navstar_poll_voter';
const deviceCookieName = '__Host-navstar_poll_device';
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const randomToken = () => Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
const originFor = request => new URL(request.url).origin;

const hash = async value => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,'0')).join('');
const guestKey = async request => { const token=cookieValue(request,guestCookieName); return token?{key:'guest:'+await hash(token),token}:null; };
const isManager = user => !!user&&['admin','principal'].includes(user.role);
const isPollOwner = (poll,user,customer=null,legacyStaffOwnerId=null) => !!poll&&((!!user?.id&&poll.created_by===user.id)||(!!customer?.id&&poll.created_by_customer===customer.id)||(!!legacyStaffOwnerId&&poll.created_by===legacyStaffOwnerId));
const canSeeAudience = (poll,user,customer=null,legacyStaffOwnerId=null) => isManager(user)||isPollOwner(poll,user,customer,legacyStaffOwnerId)||poll.audience==='public'||(poll.audience==='student'&&user?.role==='student')||(poll.audience==='staff'&&STAFF_ROLES.includes(user?.role));
const pollIsOpen = poll => poll.status==='open'&&(!poll.starts_at||Date.parse(poll.starts_at)<=Date.now())&&(!poll.ends_at||Date.parse(poll.ends_at)>=Date.now());
const normGeo = value => String(value||'').trim().toLocaleLowerCase('en');
const restrictedLevel = poll => (poll?.poll_type==='election'||poll?.poll_type==='formal_election')&&['county','constituency','ward','polling_station'].includes(String(poll?.election_level||''))?String(poll.election_level):'';
const requiredGeoFields = level => level==='county'?['county']:level==='constituency'?['county','constituency']:['county','constituency','ward'];
const geographyComplete = (level,geo) => !level||requiredGeoFields(level).every(key=>normGeo(geo?.[key]));
const voterMatchesPollArea = (poll,geo) => {
 const level=restrictedLevel(poll),expected=parseObject(poll.geography_json);
 if(!level)return true;
 if(!geographyComplete(level,geo))return false;
 return requiredGeoFields(level).every(key=>normGeo(geo?.[key])===normGeo(expected?.[key]));
};

async function shapePoll(db,poll,user,guest,deviceHash=null,customer=null,legacyStaffOwnerId=null){
 const creator=isPollOwner(poll,user,customer,legacyStaffOwnerId);
 const options=parse(poll.options_json);
 let verified=null;
 try{verified=user?.email?await db.prepare('SELECT id FROM institution_poll_verified_voters WHERE poll_id=? AND user_id=? AND email_hash=?').bind(poll.id,user.id,await hash(user.email.toLowerCase())).first():deviceHash?await db.prepare('SELECT id FROM institution_poll_verified_voters WHERE poll_id=? AND device_hash=?').bind(poll.id,deviceHash).first():null;}catch{verified=null;}
 let rows;
 try{rows=await db.prepare('SELECT voter_key,user_id,option_indexes,device_hash,geography_json FROM institution_poll_ballots WHERE poll_id=?').bind(poll.id).all();}
 catch{try{rows=await db.prepare('SELECT voter_key,user_id,option_indexes,geography_json FROM institution_poll_ballots WHERE poll_id=?').bind(poll.id).all();}catch{rows=await db.prepare('SELECT voter_key,user_id,option_indexes FROM institution_poll_ballots WHERE poll_id=?').bind(poll.id).all();}}
 const counts=options.map(()=>0); let voted=false;
 for(const row of rows.results||[]){
  if((user?.id&&row.user_id===user.id)||(guest?.key&&row.voter_key===guest.key)||(deviceHash&&row.device_hash===deviceHash))voted=true;
  for(const index of parse(row.option_indexes)){if(Number.isInteger(index)&&index>=0&&index<counts.length)counts[index]++;}
 }
 const total=(rows.results||[]).length;
 let manualFigureCount=0;
 try{const figures=await db.prepare('SELECT option_index,SUM(vote_count) AS votes FROM institution_poll_result_figures WHERE poll_id=? GROUP BY option_index').bind(poll.id).all();for(const f of figures.results||[]){const n=Number(f.votes)||0;if(Number.isInteger(f.option_index)&&f.option_index>=0&&f.option_index<counts.length){counts[f.option_index]+=n;manualFigureCount+=n;}}}catch{}
 const percentageBase=poll.allow_multiple?counts.reduce((sum,n)=>sum+n,0):total+manualFigureCount;
 const liveAreas={};
 for(const row of rows.results||[]){const geo=parseObject(row.geography_json);const area=[geo.country,geo.county,geo.constituency,geo.ward].filter(Boolean).join(' / ')||'Unspecified location';if(!liveAreas[area])liveAreas[area]={votes:0,counts:options.map(()=>0)};liveAreas[area].votes++;for(const index of parse(row.option_indexes)){if(Number.isInteger(index)&&index>=0&&index<options.length)liveAreas[area].counts[index]++;}}
 const liveResults={pollId:poll.id,title:poll.election_title||poll.question,generatedAt:new Date().toISOString(),totalVotes:total+manualFigureCount,actualBallots:total,manuallyEnteredFigures:manualFigureCount,options:options.map((name,i)=>({name,votes:counts[i],percentage:percentageBase?Math.round(counts[i]/percentageBase*10000)/100:0})),geographicBreakdown:liveAreas,classification:'PROVISIONAL'};
 const now=Date.now(),open=pollIsOpen(poll);
 const resultsVisible=poll.audience==='public'||!!restrictedLevel(poll)||poll.results_visibility==='always'||voted||poll.status==='closed'||(poll.ends_at&&Date.parse(poll.ends_at)<now);
 const comments=poll.allow_comments?await db.prepare("SELECT id,author_name,body,created_at FROM institution_poll_comments WHERE poll_id=? AND status='visible' ORDER BY created_at DESC LIMIT 30").bind(poll.id).all():{results:[]};
 let adminAssistedBallots=[];
 if(isManager(user)){try{const assisted=await db.prepare('SELECT b.id AS ballot_id,a.voter_name,a.selected_options_json,a.reason FROM institution_poll_ballots b INNER JOIN institution_poll_admin_vote_audit a ON a.ballot_id=b.id AND a.poll_id=b.poll_id WHERE b.poll_id=? ORDER BY a.rowid DESC LIMIT 300').bind(poll.id).all();adminAssistedBallots=(assisted.results||[]).map(x=>({ballotId:x.ballot_id,voterName:x.voter_name,options:parse(x.selected_options_json),reason:x.reason}));}catch{}}
 const suggestions=(isManager(user)||creator)?await db.prepare("SELECT id,suggestion,author_name,status,created_at FROM institution_poll_suggestions WHERE poll_id=? AND status='pending' ORDER BY created_at ASC").bind(poll.id).all():{results:[]};
 return {
  id:poll.id,question:poll.question,description:poll.description,audience:poll.audience||'public',category:poll.category||'community',type:poll.poll_type||'choice',canManagePoll:isManager(user),isPollCreator:creator,electionTitle:poll.election_title||poll.question,electionLevel:poll.election_level||'',geography:parseObject(poll.geography_json),candidateProfiles:parse(poll.candidate_profiles_json).map(candidate=>({...candidate,photoUrl:String(candidate?.photoUrl||candidate?.photo_url||candidate?.photoURL||'')})),optionColors:Array.isArray(parseObject(poll.geography_json).optionColors)?parseObject(poll.geography_json).optionColors:[],finalResults:poll.final_results_json?parseObject(poll.final_results_json):null,provisionalResults:poll.results_generated_json?parseObject(poll.results_generated_json):null,liveResults:resultsVisible?liveResults:null,resultsGenerated:!!poll.results_generated_json,finalisedAt:poll.finalised_at||null,finalDeclarationNumber:poll.final_declaration_number||'',
  options,counts:resultsVisible?counts:[],total:resultsVisible?total+manualFigureCount:null,manualFigureCount:resultsVisible?manualFigureCount:0,percentages:resultsVisible?counts.map(n=>percentageBase?Math.round(n/percentageBase*100):0):[],
  resultsVisible,status:open?'open':poll.status==='open'?'closed':poll.status,voted,allowMultiple:!!poll.allow_multiple,
  maxChoices:Number(poll.max_choices)||1,votingMode:poll.voting_mode||'account',emailVerified:!!verified,requiresEmailVerification:poll.poll_type==='election'||poll.poll_type==='formal_election'||poll.voting_mode==='verified_email',allowSuggestions:!!poll.allow_suggestions,
  allowComments:!!poll.allow_comments,resultsVisibility:poll.results_visibility||'after_vote',
  startsAt:poll.starts_at,endsAt:poll.ends_at,createdAt:poll.created_at,
  comments:comments.results||[],pendingSuggestions:suggestions.results||[],adminAssistedBallots
 };
}
export async function onRequestGet({request,env}){
 if(!env.DB)return error('Polls are not configured.',503);
 const staffSession=await getSession(request,env),customer=await getCustomerSession(request,env);const legacyStaffOwnerId=customer&&staffSession&&String(customer.email||'').toLowerCase()===String(staffSession.email||'').toLowerCase()?staffSession.id:null;const user=staffSession||null,manager=isManager(user),guest=await guestKey(request);
 const rows=manager
  ?await env.DB.prepare("SELECT * FROM institution_polls WHERE status IN ('pending','draft','open','closed') ORDER BY created_at DESC LIMIT 100").all()
  :await env.DB.prepare("SELECT * FROM institution_polls WHERE status IN ('open','closed') OR created_by IN (?,?) OR created_by_customer=? ORDER BY created_at DESC LIMIT 100").bind(user?.id||'',legacyStaffOwnerId||'',customer?.id||'').all();
 const deviceToken=cookieValue(request,deviceCookieName),deviceHash=deviceToken?await hash(deviceToken):null;
 const polls=[];
 for(const poll of rows.results||[]){if(!canSeeAudience(poll,user,customer,legacyStaffOwnerId))continue;polls.push(await shapePoll(env.DB,poll,user,guest,deviceHash,customer,legacyStaffOwnerId));}
 return json({polls,canManage:manager,canVoteAsGuest:true});
}
export async function onRequestPost({request,env}){
 if(!isSameOrigin(request))return error('Cross-origin request rejected.',403);
 if(!env.DB)return error('Polls are not configured.',503);
 const staffSession=await getSession(request,env),customer=await getCustomerSession(request,env);const user=staffSession||null,ownerId=user?.id||null;
 let body;try{body=await readJson(request,128000)}catch{return error('Invalid poll request.');}
 if(body.action==='admin-record-vote'){
  if(!isManager(user))return error('Only an authorised administrator can record a vote.',403);
  const pollId=safeString(body.pollId,80),voterName=safeString(body.voterName,100),reference=safeString(body.voterReference,120),reason=safeString(body.reason,300);
  const poll=await env.DB.prepare('SELECT * FROM institution_polls WHERE id=?').bind(pollId).first();
  if(!poll)return error('Select a valid election or poll.',404);
  if(!pollIsOpen(poll))return error('Votes can only be recorded while this poll is open.',409);
  if(voterName.length<2||reference.length<3||reason.length<5)return error('Enter the voter name, a unique voter reference and a reason for the assisted entry.');
  const options=parse(poll.options_json),selected=Array.isArray(body.options)?[...new Set(body.options.map(Number))]:[];
  const maxChoices=poll.allow_multiple?Math.max(1,Math.min(10,Number(poll.max_choices)||options.length)):1;
  if(!selected.length||selected.length>maxChoices||selected.some(i=>!Number.isInteger(i)||i<0||i>=options.length))return error('Select a valid option for this ballot.');
  const referenceHash=await hash(reference.trim().toLowerCase()),ballotId=uuid(),auditId=uuid();
  try{
   await env.DB.prepare('INSERT INTO institution_poll_admin_vote_audit(id,poll_id,ballot_id,admin_user_id,voter_name,voter_reference_hash,reason,selected_options_json) VALUES(?,?,?,?,?,?,?,?)')
    .bind(auditId,poll.id,ballotId,user.id,voterName,referenceHash,reason,JSON.stringify(selected)).run();
  }catch(e){return error('This voter reference has already been used for this poll, or the audit record could not be saved.',409);}
  try{
   await env.DB.prepare('INSERT INTO institution_poll_ballots(id,poll_id,voter_key,user_id,option_indexes,email_hash,device_hash,geography_json) VALUES(?,?,?,NULL,?,NULL,NULL,?)')
    .bind(ballotId,poll.id,'admin:'+referenceHash,JSON.stringify(selected),JSON.stringify({adminRecorded:true})).run();
  }catch(e){
   await env.DB.prepare('DELETE FROM institution_poll_admin_vote_audit WHERE id=?').bind(auditId).run();
   console.error('Admin-recorded poll ballot failed',e);return error('The assisted vote could not be saved. No vote was added.',500);
  }
  return json({saved:true,message:'Assisted vote recorded and added to the audit trail.'},201);
 }
 if(body.action==='add-result-figures'||body.action==='add-result-figure'){
  const pollId=safeString(body.pollId,80),poll=await env.DB.prepare('SELECT * FROM institution_polls WHERE id=?').bind(pollId).first();
  if(!poll)return error('Poll not found.',404);
  if(!isManager(user))return error('Only an authorised Navstar administrator can add result figures.',403);
  const options=parse(poll.options_json);
  const figures=Array.isArray(body.figures)?body.figures:[{optionIndex:body.optionIndex,voteCount:body.voteCount}];
  if(!figures.length||figures.length>100)return error('Enter at least one candidate figure.');
  const entries=figures.map(x=>({optionIndex:Number(x.optionIndex),voteCount:Number(x.voteCount)}));
  if(entries.some(x=>!Number.isInteger(x.optionIndex)||x.optionIndex<0||x.optionIndex>=options.length||!Number.isSafeInteger(x.voteCount)||x.voteCount<0||x.voteCount>100000000))return error('Enter a valid non-negative whole-number figure for each candidate.');
  const statements=entries.filter(x=>x.voteCount>0).map(x=>env.DB.prepare('INSERT INTO institution_poll_result_figures(id,poll_id,option_index,vote_count,source,reason,actor_id) VALUES(?,?,?,?,?,?,?)') .bind(uuid(),pollId,x.optionIndex,x.voteCount,'','',ownerId));
  if(statements.length)await env.DB.batch(statements);
  return json({saved:true,message:'Candidate figures saved successfully.'},201);
 }
 if(body.action==='edit-admin-vote'){
  const pollId=safeString(body.pollId,80),ballotId=safeString(body.ballotId,80);
  const poll=await env.DB.prepare('SELECT * FROM institution_polls WHERE id=?').bind(pollId).first();
  if(!poll)return error('Poll not found.',404);
  if(!isManager(user))return error('Only an authorised Navstar administrator can edit assisted votes.',403);
  const audit=await env.DB.prepare('SELECT * FROM institution_poll_admin_vote_audit WHERE poll_id=? AND ballot_id=?').bind(pollId,ballotId).first();
  if(!audit)return error('Only administrator-assisted ballots can be edited here. Original voter-submitted ballots are locked.',403);
  const ballot=await env.DB.prepare('SELECT id,option_indexes FROM institution_poll_ballots WHERE id=? AND poll_id=?').bind(ballotId,pollId).first();
  if(!ballot)return error('Recorded ballot not found.',404);
  const options=parse(poll.options_json),selected=Array.isArray(body.options)?[...new Set(body.options.map(Number))]:[];
  const maxChoices=poll.allow_multiple?Math.max(1,Math.min(10,Number(poll.max_choices)||options.length)):1;
  if(!selected.length||selected.length>maxChoices||selected.some(n=>!Number.isInteger(n)||n<0||n>=options.length))return error('Select valid option(s) before saving.');
  const previous=String(ballot.option_indexes||'[]'),updated=JSON.stringify(selected);
  await env.DB.batch([
   env.DB.prepare('INSERT INTO institution_poll_vote_edit_audit(id,poll_id,ballot_id,actor_id,previous_options_json,updated_options_json,reason) VALUES(?,?,?,?,?,?,?)').bind(uuid(),pollId,ballotId,ownerId,previous,updated,''),
   env.DB.prepare('UPDATE institution_poll_ballots SET option_indexes=? WHERE id=? AND poll_id=?').bind(updated,ballotId,pollId),
   env.DB.prepare('UPDATE institution_poll_admin_vote_audit SET selected_options_json=? WHERE poll_id=? AND ballot_id=?').bind(updated,pollId,ballotId)
  ]);
  return json({saved:true,message:'Assisted vote updated successfully. The previous selection remains in the audit history.'});
 }
 if(body.action==='request-email-verification'){
  const poll=await env.DB.prepare('SELECT * FROM institution_polls WHERE id=?').bind(safeString(body.pollId,80)).first();
  if(!poll||!pollIsOpen(poll))return error('This poll is not currently accepting votes.');
  if(!canSeeAudience(poll,user,customer))return error('This poll is restricted to its selected audience.',403);
  const email=(user?.email||safeString(body.email,254)).trim().toLowerCase();
  if(user&&body.email&&email!==String(user.email).toLowerCase())return error('Use the email address registered to your signed-in Navstar account.',403);
  if(!emailPattern.test(email)||email.length>254)return error('Enter a valid email address.');
  const emailHash=await hash(email);
  const existing=await env.DB.prepare('SELECT id FROM institution_poll_verified_voters WHERE poll_id=? AND email_hash=?').bind(poll.id,emailHash).first();
  if(existing)return json({verified:true,message:'This email is already verified for this poll.'});
  const token=randomToken(),tokenHash=await hash(token),deviceToken=cookieValue(request,deviceCookieName)||randomToken(),deviceHash=await hash(deviceToken);
  await env.DB.prepare('INSERT INTO institution_poll_email_tokens(id,poll_id,user_id,email_hash,token_hash,device_hash,expires_at) VALUES(?,?,?,?,?,?,?)')
   .bind(uuid(),poll.id,user?.id||null,emailHash,tokenHash,deviceHash,new Date(Date.now()+15*60*1000).toISOString()).run();
  const link=originFor(request)+'/polls?verify='+encodeURIComponent(token)+'&poll='+encodeURIComponent(poll.id);
  const sent=await sendBrandedEmail(env,{email,subject:'Verify your Navstar Polls vote',heading:'Confirm your voting email',message:'Use the secure link below to verify that you control this email address and continue to the Navstar Polls voting page. This link expires in 15 minutes and can only be used once. If you did not request this, ignore this email.'+'\\n\\n'+link,preheader:'Secure one-time voting email verification',details:[{label:'Poll',value:poll.question},{label:'Link expiry',value:'15 minutes'}]});
  if(!sent.ok)return error('We could not send the verification email. Please try again later.',503);
  const headers=deviceToken===cookieValue(request,deviceCookieName)?{}:{'Set-Cookie':deviceCookieName+'='+deviceToken+'; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax'};
  return json({sent:true,message:'A secure voting link has been sent to your email. Open it to verify and continue voting.'},200,headers);
 }
 if(body.action==='confirm-email-verification'){
  const token=safeString(body.token,128);
  if(!/^[a-f0-9]{64}$/.test(token))return error('This verification link is invalid or incomplete.');
  const row=await env.DB.prepare('SELECT * FROM institution_poll_email_tokens WHERE token_hash=? AND consumed_at IS NULL AND expires_at>?').bind(await hash(token),new Date().toISOString()).first();
  if(!row)return error('This verification link has expired or has already been used. Request a new link.');
  const poll=await env.DB.prepare('SELECT * FROM institution_polls WHERE id=?').bind(row.poll_id).first();
  if(!poll)return error('Poll not found.',404);
  if(row.user_id){
   const account=await env.DB.prepare('SELECT id,email FROM users WHERE id=? AND status=\'active\'').bind(row.user_id).first();
   if(!account||await hash(String(account.email).toLowerCase())!==row.email_hash)return error('The account email has changed. Request a new verification link.',409);
   await env.DB.prepare('UPDATE users SET email_verified_at=COALESCE(email_verified_at,CURRENT_TIMESTAMP) WHERE id=?').bind(row.user_id).run();
  }
  const verifiedDeviceToken=randomToken(),verifiedDeviceHash=await hash(verifiedDeviceToken);
  try{
   await env.DB.prepare('INSERT INTO institution_poll_verified_voters(id,poll_id,email_hash,user_id,device_hash) VALUES(?,?,?,?,?)').bind(uuid(),row.poll_id,row.email_hash,row.user_id,verifiedDeviceHash).run();
  }catch{return error('This email or account has already been verified for this poll.',409);}
  await env.DB.prepare('UPDATE institution_poll_email_tokens SET consumed_at=CURRENT_TIMESTAMP WHERE id=?').bind(row.id).run();
  return json({verified:true,pollId:row.poll_id,message:'Email verified. Continue to the poll to cast your vote.'},200,{'Set-Cookie':deviceCookieName+'='+verifiedDeviceToken+'; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax'});
 }
 if(body.action==='vote'){
  const poll=await env.DB.prepare('SELECT * FROM institution_polls WHERE id=?').bind(safeString(body.pollId,80)).first();
  if(!poll)return error('Poll not found.',404);
  if(!pollIsOpen(poll))return error('This poll is not currently accepting votes.');
  if(!canSeeAudience(poll,user,customer))return error('This poll is restricted to its selected audience.',403);
  if(restrictedLevel(poll)&&!voterMatchesPollArea(poll,body.geography))return error('You are outside this election’s eligible area. You can view the results, but voting is restricted to the selected county, constituency and ward.',403);
  if(poll.voting_mode==='account'&&!user)return error('Sign in to vote in this poll.',401);
  const needsEmailVerification=true;
  let verifiedVoter=null;
  if(needsEmailVerification){
   const email=user?.email?String(user.email).toLowerCase():'';
   if(user&&!email)return error('Your Navstar account does not have an email address. Contact support.',403);
   const emailHash=email?await hash(email):null;
   const deviceToken=cookieValue(request,deviceCookieName),deviceHash=deviceToken?await hash(deviceToken):null;
   verifiedVoter=user?await env.DB.prepare('SELECT * FROM institution_poll_verified_voters WHERE poll_id=? AND user_id=? AND email_hash=?').bind(poll.id,user.id,emailHash).first():deviceHash?await env.DB.prepare('SELECT * FROM institution_poll_verified_voters WHERE poll_id=? AND device_hash=?').bind(poll.id,deviceHash).first():null;
   if(!verifiedVoter)return error('Verify your email using the secure link sent to your inbox before voting.',403);
  }
  let guest=await guestKey(request),cookie='';
  if(!user&&!guest){
   const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
   guest={token,key:'guest:'+await hash(token)};
   cookie=guestCookieName+'='+token+'; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax';
  }
  const options=parse(poll.options_json),selected=Array.isArray(body.options)?[...new Set(body.options.map(Number))]:[];
  const geography=body.geography&&typeof body.geography==='object'?JSON.stringify(body.geography):'{}';
  const maxChoices=poll.allow_multiple?Math.max(1,Math.min(10,Number(poll.max_choices)||options.length)):1;
  if(!selected.length||selected.length>maxChoices||selected.some(i=>!Number.isInteger(i)||i<0||i>=options.length))return error('Select a valid number of poll options.');
  const voterKey=user?'account:'+user.id:verifiedVoter?'email:'+verifiedVoter.email_hash:guest.key;
  // Check each enforced voter identity before inserting so a genuine duplicate is
  // distinguished from unrelated database/schema failures.
  if(user){
   const accountBallot=await env.DB.prepare('SELECT id FROM institution_poll_ballots WHERE poll_id=? AND user_id=?').bind(poll.id,user.id).first();
   if(accountBallot)return error('A vote has already been recorded for this poll from your signed-in account. Each account can vote once.',409);
  }
  if(needsEmailVerification&&verifiedVoter){
   const existingEmailBallot=await env.DB.prepare('SELECT id FROM institution_poll_ballots WHERE poll_id=? AND email_hash=?').bind(poll.id,verifiedVoter.email_hash).first();
   if(existingEmailBallot)return error('A vote has already been recorded for this verified email address. Each verified email can vote once.',409);
  }
  if(!user&&guest?.key){
   const guestBallot=await env.DB.prepare('SELECT id FROM institution_poll_ballots WHERE poll_id=? AND voter_key=?').bind(poll.id,guest.key).first();
   if(guestBallot)return error('A vote has already been recorded from this browser for this poll. Each browser can vote once.',409);
  }
  try{await env.DB.prepare('INSERT INTO institution_poll_ballots(id,poll_id,voter_key,user_id,option_indexes,email_hash,device_hash,geography_json) VALUES(?,?,?,?,?,?,?,?)').bind(uuid(),poll.id,voterKey,user?.id||null,JSON.stringify(selected),verifiedVoter?.email_hash||null,verifiedVoter?.device_hash||null,geography).run();}
  catch(insertError){
   // A concurrent submission can still win between the checks and INSERT.
   const duplicate=await env.DB.prepare('SELECT id FROM institution_poll_ballots WHERE poll_id=? AND (voter_key=? OR (? IS NOT NULL AND user_id=?) OR (? IS NOT NULL AND email_hash=?)) LIMIT 1').bind(poll.id,voterKey,user?.id||null,user?.id||null,verifiedVoter?.email_hash||null,verifiedVoter?.email_hash||null).first();
   if(duplicate)return error('A vote has already been recorded for this poll from this account or verified email. Each voter can vote once.',409);
   console.error('Navstar Polls ballot insert failed',insertError);
   return error('Your vote could not be saved because of a server error. No duplicate vote was detected. Please try again or contact the poll administrator.',500);
  }
  return json({saved:true,poll:await shapePoll(env.DB,poll,user,guest,null,customer)},200,cookie?{'Set-Cookie':cookie}:{});
 }
 if(body.action==='suggest'){
  const poll=await env.DB.prepare('SELECT * FROM institution_polls WHERE id=?').bind(safeString(body.pollId,80)).first();
  if(!poll||!pollIsOpen(poll))return error('This poll is not accepting suggestions.');
  if(!poll.allow_suggestions)return error('Suggestions are disabled for this poll.');
  if(!canSeeAudience(poll,user,customer))return error('This poll is restricted to its selected audience.',403);
  const suggestion=safeString(body.suggestion,160);
  if(suggestion.length<2)return error('Enter a suggestion of at least two characters.');
  const current=parse(poll.options_json);
  if(current.some(v=>v.toLowerCase()===suggestion.toLowerCase()))return error('That option already exists.');
  const author=safeString(user?.name||body.authorName||'Community member',80)||'Community member';
  await env.DB.prepare("INSERT INTO institution_poll_suggestions(id,poll_id,suggestion,author_name,user_id,status) VALUES(?,?,?,?,?,'pending')").bind(uuid(),poll.id,suggestion,author,user?.id||null).run();
  return json({submitted:true,message:'Your suggestion has been sent for review.'},201);
 }
 if(body.action==='comment'){
  const poll=await env.DB.prepare('SELECT * FROM institution_polls WHERE id=?').bind(safeString(body.pollId,80)).first();
  if(!poll||!poll.allow_comments)return error('Discussion is not enabled for this poll.');
  if(!canSeeAudience(poll,user))return error('This poll is restricted to its selected audience.',403);
  const comment=safeString(body.comment,1000);
  if(comment.length<2)return error('Write a comment before submitting.');
  const author=safeString(user?.name||body.authorName||'Community member',80)||'Community member';
  await env.DB.prepare("INSERT INTO institution_poll_comments(id,poll_id,author_name,user_id,body,status) VALUES(?,?,?,?,?,'visible')").bind(uuid(),poll.id,author,user?.id||null,comment).run();
  return json({submitted:true},201);
 }
 // New polls are published immediately when creation succeeds; no administrator approval is required.
 if(!customer&&!isManager(user))return error('Sign in to your Navstar customer account before creating a poll. Student and ordinary staff sessions cannot create polls.',403);
 const question=safeString(body.question,300),description=safeString(body.description,3000);
 const options=Array.isArray(body.options)?body.options.map(v=>safeString(v,120)).filter(Boolean):[];
 const audience=['public','student','staff'].includes(body.audience)?body.audience:'public';
 const category=['community','campus','services','courses','events','technology','general'].includes(body.category)?body.category:'community';
 if(question.length<5||options.length<2||options.length>12||new Set(options.map(x=>x.toLowerCase())).size!==options.length)return error('Enter a question and 2–12 unique options.');
 const starts=body.startsAt?safeString(body.startsAt,40):null,ends=body.endsAt?safeString(body.endsAt,40):null;
 const pollType=['choice','survey','election','referendum','nomination','ranked_choice'].includes(body.pollType)?body.pollType:'choice';
 const electionLevel=['national','county','constituency','ward','polling_station','institution','organisation','custom'].includes(body.electionLevel)?body.electionLevel:'';
 const electionTitle=safeString(body.electionTitle,180);
 const geography=body.geography&&typeof body.geography==='object'?body.geography:{};
 if(pollType==='election'&&['county','constituency','ward','polling_station'].includes(electionLevel)&&!geographyComplete(electionLevel,geography))return error('Select the complete eligible voting area: county, constituency and ward as required by the selected voting level.');
  const optionColors=Array.isArray(body.optionColors)?body.optionColors.slice(0,12).map(c=>/^#[0-9a-f]{6}$/i.test(String(c))?String(c):'#2563eb'):options.map((_,i)=>['#2563eb','#059669','#d97706','#7c3aed','#db2777','#0891b2','#ea580c','#4f46e5','#65a30d','#e11d48','#0d9488','#9333ea'][i%12]);geography.optionColors=optionColors;
 const candidateProfiles=Array.isArray(body.candidateProfiles)?body.candidateProfiles.slice(0,30).map(c=>({name:safeString(c?.name,120),photoUrl:safeString(c?.photoUrl,600),party:safeString(c?.party,120),position:safeString(c?.position,120),biography:safeString(c?.biography,1200),manifesto:safeString(c?.manifesto,2000)})):[];
 if(pollType==='election'){if(!electionTitle||!electionLevel)return error('Election title and voting level are required.');if(candidateProfiles.length!==options.length||candidateProfiles.some((c,i)=>!c.name||c.name!==options[i]))return error('Every election option must have a matching candidate profile.');for(const c of candidateProfiles){if(c.photoUrl&&!(c.photoUrl.startsWith('https://')||c.photoUrl.startsWith('/api/polls/candidate-photo/')))return error('Upload a candidate photograph or use a secure HTTPS image link.');}}
 if(starts&&!Number.isFinite(Date.parse(starts)))return error('Invalid poll start date.');
 if(ends&&(!Number.isFinite(Date.parse(ends))||(starts&&Date.parse(ends)<=Date.parse(starts))))return error('Poll end must follow its start.');
 const allowMultiple=!!body.allowMultiple,maxChoices=allowMultiple?Math.max(2,Math.min(10,Number(body.maxChoices)||options.length)):1;
 const votingMode=['public','account'].includes(body.votingMode)?body.votingMode:'public';
 const resultsVisibility=['always','after_vote','after_close'].includes(body.resultsVisibility)?body.resultsVisibility:'after_vote';
 const creationKey=safeString(body.creationKey,80)||null;
 if(creationKey){
  const prior=await env.DB.prepare('SELECT id,status FROM institution_polls WHERE creation_key=?').bind(creationKey).first();
  if(prior)return json({created:true,id:prior.id,status:prior.status||'open',duplicateRequest:true},200);
 }
 const id=uuid(),status='open';
 try{
  await env.DB.prepare('INSERT INTO institution_polls(id,question,description,options_json,audience,allow_multiple,anonymous,status,starts_at,ends_at,created_by,created_by_customer,category,poll_type,voting_mode,allow_suggestions,allow_comments,results_visibility,max_choices,election_title,election_level,geography_json,candidate_profiles_json,creation_key) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
   .bind(id,question,description,JSON.stringify(options),audience,allowMultiple?1:0,1,status,starts,ends,ownerId,customer?.id||null,category,pollType,votingMode,body.allowSuggestions?1:0,body.allowComments===false?0:1,resultsVisibility,maxChoices,electionTitle,electionLevel,JSON.stringify(geography),JSON.stringify(candidateProfiles),creationKey).run();
 }catch(insertError){
  if(creationKey){
   const prior=await env.DB.prepare('SELECT id,status FROM institution_polls WHERE creation_key=?').bind(creationKey).first();
   if(prior)return json({created:true,id:prior.id,status:prior.status||'open',duplicateRequest:true},200);
  }
  throw insertError;
 }
 return json({created:true,id,status},201);
}
export async function onRequestPatch({request,env}){
 if(!isSameOrigin(request))return error('Cross-origin request rejected.',403);
 const staffSession=await getSession(request,env),customer=await getCustomerSession(request,env);const legacyStaffOwnerId=customer&&staffSession&&String(customer.email||'').toLowerCase()===String(staffSession.email||'').toLowerCase()?staffSession.id:null;const actor=staffSession||null,ownerId=actor?.id||null;
 let body;try{body=await readJson(request,128000)}catch{return error('Invalid poll update.');}
 const id=safeString(body.id,80);
 if(body.action==='edit-poll'){
  const poll=await env.DB.prepare('SELECT * FROM institution_polls WHERE id=?').bind(id).first();
  if(!poll)return error('Poll not found.',404);
  if(!isManager(actor)&&!isPollOwner(poll,actor,customer,legacyStaffOwnerId))return error('Only the poll creator or a Navstar administrator can edit this poll.',403);
  const ballotCount=await env.DB.prepare('SELECT COUNT(*) AS total FROM institution_poll_ballots WHERE poll_id=?').bind(id).first();
  const hasBallots=Number(ballotCount?.total||0)>0;
  const submittedQuestion=safeString(body.question,300),description=safeString(body.description,3000),submittedOptions=Array.isArray(body.options)?body.options.map(v=>safeString(v,120)).filter(Boolean):[];
  const question=hasBallots?poll.question:submittedQuestion,options=hasBallots?parse(poll.options_json):submittedOptions;
  if(question.length<5||options.length<2||options.length>12||new Set(options.map(x=>x.toLowerCase())).size!==options.length)return error('Enter a question and 2–12 unique options.');
  const submittedType=['choice','survey','election','referendum','nomination','ranked_choice'].includes(body.pollType)?body.pollType:'choice';
  const pollType=hasBallots?(poll.poll_type||'choice'):submittedType;
  // Election identity and candidate biographies are descriptive records, not ballot selections.
  // They remain editable after voting begins; only the question and option list stay locked.
  const electionTitle=safeString(body.electionTitle,180)||safeString(body.officialName,180)||poll.election_title||question;
  const electionLevel=['national','county','constituency','ward','polling_station','institution','organisation','custom'].includes(body.electionLevel)?body.electionLevel:(poll.election_level||'');
  const submittedCandidates=Array.isArray(body.candidateProfiles)?body.candidateProfiles.slice(0,30).map(c=>({name:safeString(c?.name,120),photoUrl:safeString(c?.photoUrl||c?.photo_url||c?.photoURL,600),party:safeString(c?.party,120),position:safeString(c?.position,120),biography:safeString(c?.biography,1200),manifesto:safeString(c?.manifesto,2000)})):[];
  const storedCandidates=parse(poll.candidate_profiles_json);
  const candidateSource=submittedCandidates.length?submittedCandidates:(Array.isArray(storedCandidates)?storedCandidates:[]);
  // Keep one profile for every ballot option. Candidate names are anchored to the
  // actual option text so blank, stale, or reordered profile names cannot block
  // saving descriptive election details or alter recorded ballots.
  const candidateProfiles=options.map((option,index)=>{
   const normalized=String(option||'').trim().toLowerCase();
   const submittedMatch=candidateSource.find(c=>String(c?.name||'').trim().toLowerCase()===normalized)||candidateSource[index]||{};
   const storedMatch=(Array.isArray(storedCandidates)?storedCandidates:[]).find(c=>String(c?.name||'').trim().toLowerCase()===normalized)||storedCandidates[index]||{};
   const matched={...storedMatch,...submittedMatch};
   return {
    name:option,
    photoUrl:safeString(submittedMatch.photoUrl||submittedMatch.photo_url||submittedMatch.photoURL||storedMatch.photoUrl||storedMatch.photo_url||storedMatch.photoURL,600),
    party:safeString(matched.party,120),
    position:safeString(matched.position,120),
    biography:safeString(matched.biography,1200),
    manifesto:safeString(matched.manifesto,2000)
   };
  });
  if(pollType==='election'&&(!electionTitle||!electionLevel))return error('Enter the official election name and select its voting level.');
  for(const c of candidateProfiles){if(c.photoUrl&&!(c.photoUrl.startsWith('https://')||c.photoUrl.startsWith('/api/polls/candidate-photo/')))return error('Upload a candidate photograph or use a secure HTTPS image link.');}
  const submittedGeography=body.geography&&typeof body.geography==='object'?body.geography:{};
  const existingGeography=parseObject(poll.geography_json),geography=Object.keys(submittedGeography).length?submittedGeography:existingGeography;
  const geographyWasChanged=['country','county','constituency','ward','pollingStation'].some(key=>safeString(submittedGeography[key],160)!==safeString(existingGeography[key],160));
  // Candidate biographies/photos can still be edited on older polls whose saved
  // geographic details were incomplete; validate completeness when geography changes.
  if(pollType==='election'&&geographyWasChanged&&['county','constituency','ward','polling_station'].includes(electionLevel)&&!geographyComplete(electionLevel,geography))return error('Select the complete eligible voting area: county, constituency and ward as required by the selected voting level.');
  const colors=Array.isArray(body.optionColors)?body.optionColors.slice(0,12).map(c=>/^#[0-9a-f]{6}$/i.test(String(c))?String(c):'#2563eb'):[];
  if(colors.length)geography.optionColors=colors;
  const starts=body.startsAt?safeString(body.startsAt,40):null,ends=body.endsAt?safeString(body.endsAt,40):null;
  if(starts&&!Number.isFinite(Date.parse(starts)))return error('Invalid poll start date.');
  if(ends&&(!Number.isFinite(Date.parse(ends))||(starts&&Date.parse(ends)<=Date.parse(starts))))return error('Poll end must follow its start.');
  const submittedAudience=['public','student','staff'].includes(body.audience)?body.audience:'public';
  const audience=hasBallots?(poll.audience||'public'):submittedAudience;
  const category=['community','campus','services','courses','events','technology','general'].includes(body.category)?body.category:'community';
  const allowMultiple=hasBallots?!!poll.allow_multiple:!!body.allowMultiple,maxChoices=hasBallots?(Number(poll.max_choices)||1):(allowMultiple?Math.max(2,Math.min(10,Number(body.maxChoices)||options.length)):1);
  const votingMode=hasBallots?(poll.voting_mode||'public'):(['public','account'].includes(body.votingMode)?body.votingMode:'public');
  const resultsVisibility=['always','after_vote','after_close'].includes(body.resultsVisibility)?body.resultsVisibility:'after_vote';
  let updateResult;
  try{
   updateResult=await env.DB.prepare('UPDATE institution_polls SET question=?,description=?,options_json=?,audience=?,allow_multiple=?,starts_at=?,ends_at=?,category=?,poll_type=?,voting_mode=?,allow_suggestions=?,allow_comments=?,results_visibility=?,max_choices=?,election_title=?,election_level=?,geography_json=?,candidate_profiles_json=?,updated_at=CURRENT_TIMESTAMP WHERE id=?')
    .bind(question,description,JSON.stringify(options),audience,allowMultiple?1:0,starts,ends,category,pollType,votingMode,body.allowSuggestions?1:0,body.allowComments===false?0:1,resultsVisibility,maxChoices,electionTitle,electionLevel,JSON.stringify(geography),JSON.stringify(candidateProfiles),id).run();
  }catch(saveError){console.error('Poll edit save failed',id,saveError);return error('The poll could not be saved to the database. Your existing poll and ballots were left unchanged. Please try again later.',500);}
  if(!Number(updateResult?.meta?.changes))return error('No poll record was updated. Refresh the poll list and try again.',409);
  return json({saved:true,id,message:hasBallots?'Safe poll settings saved. Ballot-defining details remain unchanged because votes have already been recorded.':'Poll changes saved successfully.'});
 }
 if(['generate-results','finalise-results'].includes(body.action)){
  const poll=await env.DB.prepare('SELECT * FROM institution_polls WHERE id=?').bind(id).first();if(!poll)return error('Poll not found.',404);
  if(body.action==='finalise-results'&&!isManager(actor)&&!isPollOwner(poll,actor,customer,legacyStaffOwnerId))return error('Only the poll creator or a Navstar administrator can publish official results.',403);
  if(body.action==='generate-results'&&!isManager(actor)&&!isPollOwner(poll,actor,customer,legacyStaffOwnerId))return error('Only the poll creator or a Navstar administrator can generate result reports.',403);
  if(body.action==='finalise-results'&&poll.status!=='closed')return error('Close the election before declaring final results.',409);
  const ballots=await env.DB.prepare('SELECT option_indexes,geography_json FROM institution_poll_ballots WHERE poll_id=?').bind(id).all();const opts=parse(poll.options_json),counts=opts.map(()=>0),areas={};
  for(const b of ballots.results||[]){const selected=parse(b.option_indexes);for(const n of selected){if(Number.isInteger(n)&&n>=0&&n<counts.length)counts[n]++;}const geo=parseObject(b.geography_json);const key=[geo.country,geo.county,geo.constituency,geo.ward,geo.pollingStation].filter(Boolean).join(' / ')||'Unspecified location';if(!areas[key])areas[key]={votes:0,counts:opts.map(()=>0)};areas[key].votes++;for(const n of selected){if(Number.isInteger(n)&&n>=0&&n<opts.length)areas[key].counts[n]++;}}
  let manualFigureCount=0;const figureRows=await env.DB.prepare('SELECT option_index,SUM(vote_count) AS votes FROM institution_poll_result_figures WHERE poll_id=? GROUP BY option_index').bind(id).all();for(const f of figureRows.results||[]){const n=Number(f.votes)||0;if(Number.isInteger(f.option_index)&&f.option_index>=0&&f.option_index<counts.length){counts[f.option_index]+=n;manualFigureCount+=n;}}
  const actualBallots=(ballots.results||[]).length,total=actualBallots+manualFigureCount,base=poll.allow_multiple?counts.reduce((a,b)=>a+b,0):total;const snapshot={pollId:id,title:poll.election_title||poll.question,generatedAt:new Date().toISOString(),totalVotes:total,actualBallots,manuallyEnteredFigures:manualFigureCount,options:opts.map((name,i)=>({name,votes:counts[i],percentage:base?Math.round(counts[i]/base*10000)/100:0})),geographicBreakdown:areas,classification:body.action==='finalise-results'?'FINAL':'PROVISIONAL'};const jsonSnapshot=JSON.stringify(snapshot),note=safeString(body.note,1000);
  if(body.action==='generate-results'){await env.DB.prepare('UPDATE institution_polls SET results_generated_json=?,results_generated_by=?,results_generated_at=CURRENT_TIMESTAMP WHERE id=?').bind(jsonSnapshot,ownerId,id).run();await env.DB.prepare(`INSERT INTO institution_poll_result_audit(id,poll_id,action,actor_id,snapshot_json,note) VALUES(?,?,'generated',?,?,?)`).bind(uuid(),id,ownerId,jsonSnapshot,note).run();}
  else{const declaration=safeString(body.declarationNumber,80)||('NAV-POLL-'+new Date().getFullYear()+'-'+id.slice(0,8).toUpperCase());snapshot.classification='FINAL';snapshot.declarationNumber=declaration;snapshot.declarationNote=note;snapshot.finalisedBy=actor?.name||actor?.email||customer?.fullName||customer?.email||ownerId;const finalJson=JSON.stringify(snapshot);await env.DB.prepare('UPDATE institution_polls SET final_results_json=?,finalised_by=?,finalised_at=CURRENT_TIMESTAMP,final_declaration_note=?,final_declaration_number=? WHERE id=?').bind(finalJson,snapshot.finalisedBy,note,declaration,id).run();await env.DB.prepare(`INSERT INTO institution_poll_result_audit(id,poll_id,action,actor_id,snapshot_json,note) VALUES(?,?,'finalised',?,?,?)`).bind(uuid(),id,ownerId,finalJson,note).run();}
  return json({saved:true,results:snapshot});
 }
 if(['approve-suggestion','moderate-comment','moderate-suggestion'].includes(body.action)&&!isManager(actor))return error('Only an authorised Navstar administrator can review suggestions and comments.',403);
 if(body.action==='approve-suggestion'){
  const suggestion=await env.DB.prepare("SELECT * FROM institution_poll_suggestions WHERE id=? AND status='pending'").bind(safeString(body.suggestionId,80)).first();
  if(!suggestion)return error('Suggestion not found.',404);
  const poll=await env.DB.prepare('SELECT * FROM institution_polls WHERE id=?').bind(suggestion.poll_id).first();
  if(!poll)return error('Poll not found.',404);
  const options=parse(poll.options_json);
  if(!options.some(v=>v.toLowerCase()===suggestion.suggestion.toLowerCase())){
   if(options.length>=30)return error('This poll has reached its 30-option limit.');
   options.push(suggestion.suggestion);
   await env.DB.prepare('UPDATE institution_polls SET options_json=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(JSON.stringify(options),poll.id).run();
  }
  await env.DB.prepare("UPDATE institution_poll_suggestions SET status='approved' WHERE id=?").bind(suggestion.id).run();
  return json({saved:true});
 }
 if(body.action==='moderate-comment'){
  const status=['visible','hidden','pending'].includes(body.status)?body.status:'hidden';
  const result=await env.DB.prepare('UPDATE institution_poll_comments SET status=? WHERE id=?').bind(status,safeString(body.commentId,80)).run();
  return result.meta?.changes?json({saved:true}):error('Comment not found.',404);
 }
 if(body.action==='moderate-suggestion'){
  const status=['rejected','pending'].includes(body.status)?body.status:'rejected';
  const result=await env.DB.prepare('UPDATE institution_poll_suggestions SET status=? WHERE id=?').bind(status,safeString(body.suggestionId,80)).run();
  return result.meta?.changes?json({saved:true}):error('Suggestion not found.',404);
 }
 const existing=await env.DB.prepare('SELECT * FROM institution_polls WHERE id=?').bind(id).first();if(!existing||(!isManager(actor)&&!isPollOwner(existing,actor,customer,legacyStaffOwnerId)))return error('Only the poll creator or a Navstar administrator can change this poll status.',403);
 const status=safeString(body.status,20);
 if(!id||!['open','closed','draft'].includes(status))return error('Invalid poll status.');
 const result=await env.DB.prepare('UPDATE institution_polls SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(status,id).run();
 if(!result.meta?.changes)return error('Poll not found.',404);
 return json({saved:true});
}
export async function onRequestDelete({request,env}){
 if(!isSameOrigin(request))return error('Cross-origin request rejected.',403);
 const staffSession=await getSession(request,env),customer=await getCustomerSession(request,env);const legacyStaffOwnerId=customer&&staffSession&&String(customer.email||'').toLowerCase()===String(staffSession.email||'').toLowerCase()?staffSession.id:null;const actor=customer?null:staffSession,ownerId=actor?.id||null;
 const id=safeString(new URL(request.url).searchParams.get('id'),80);
 if(!id)return error('Poll ID is required.');
 const poll=await env.DB.prepare('SELECT * FROM institution_polls WHERE id=?').bind(id).first();
 if(!poll)return error('Poll not found.',404);
 if(!isManager(actor)&&!isPollOwner(poll,actor,customer,legacyStaffOwnerId))return error('Only the poll creator or a Navstar administrator can delete this poll.',403);
 await env.DB.prepare("UPDATE institution_polls SET status='deleted',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(id).run();
 return json({deleted:true,message:'Poll removed from public listings. Existing records are retained securely.'});
}
