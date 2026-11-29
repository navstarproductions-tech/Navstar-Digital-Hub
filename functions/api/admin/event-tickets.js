import { requireRole } from '../../_shared/auth.js';
import { error,isSameOrigin,json,readJson,safeString,uuid } from '../../_shared/http.js';
export async function onRequestGet({request,env}){
 if(!env.DB)return error('Event ticketing is unavailable.',503);
 const access=await requireRole(request,env,['admin','principal']);if(access.response)return access.response;
 const events=await env.DB.prepare("SELECT id,title,slug,venue,starts_at AS startsAt,ends_at AS endsAt,status FROM institution_posts WHERE post_type='event' AND status!='archived' ORDER BY starts_at DESC").all();
 const eventId=safeString(new URL(request.url).searchParams.get('eventId'),80)||events.results?.[0]?.id||'';
 if(!eventId)return json({events:events.results||[],ticketTypes:[],orders:[]});
 const event=await env.DB.prepare("SELECT id,title,slug,venue,starts_at AS startsAt,ends_at AS endsAt,status FROM institution_posts WHERE id=? AND post_type='event'").bind(eventId).first();
 if(!event)return error('Event not found.',404);
 const ticketTypes=await env.DB.prepare('SELECT t.*,t.capacity-t.sold_count AS remaining FROM institution_event_ticket_types t WHERE t.event_id=? ORDER BY t.created_at').bind(eventId).all();
 const orders=await env.DB.prepare(`SELECT o.id,o.buyer_name,o.buyer_email,o.buyer_phone,o.quantity,o.unit_price,o.total_amount,o.status,o.created_at,t.name AS ticket_type,p.receipt_number AS mpesa_receipt,p.internal_receipt_number AS navstar_receipt,
  (SELECT GROUP_CONCAT(k.ticket_code,', ') FROM institution_event_tickets k WHERE k.order_id=o.id) AS ticket_codes
  FROM institution_event_ticket_orders o JOIN institution_event_ticket_types t ON t.id=o.ticket_type_id
  LEFT JOIN payments p ON p.purpose='service' AND p.reference_id=o.service_request_id AND p.status='paid'
  WHERE o.event_id=? ORDER BY o.created_at DESC LIMIT 500`).bind(eventId).all();
 return json({events:events.results||[],event,ticketTypes:ticketTypes.results||[],orders:orders.results||[]});
}
export async function onRequestPost({request,env}){
 if(!isSameOrigin(request))return error('Cross-origin request rejected.',403);
 if(!env.DB)return error('Event ticketing is unavailable.',503);
 const access=await requireRole(request,env,['admin']);if(access.response)return access.response;
 let body;try{body=await readJson(request,8192)}catch{return error('Invalid ticket type.');}
 const eventId=safeString(body.eventId,80),name=safeString(body.name,100),description=safeString(body.description,500),price=Number(body.price),capacity=Number(body.capacity),salesStart=safeString(body.salesStart,40),salesEnd=safeString(body.salesEnd,40);
 const event=await env.DB.prepare("SELECT id FROM institution_posts WHERE id=? AND post_type='event' AND status!='archived'").bind(eventId).first();
 if(!event||name.length<2||!Number.isSafeInteger(price)||price<1||price>150000||!Number.isSafeInteger(capacity)||capacity<1||capacity>50000)return error('Enter an event, ticket name, valid KSh price and capacity.');
 if(salesStart&&!Number.isFinite(Date.parse(salesStart)))return error('Enter a valid ticket sales start date.');
 if(salesEnd&&(!Number.isFinite(Date.parse(salesEnd))||(salesStart&&Date.parse(salesEnd)<=Date.parse(salesStart))))return error('Ticket sales end must be after the sales start.');
 const id=uuid();
 await env.DB.prepare('INSERT INTO institution_event_ticket_types(id,event_id,name,description,price,capacity,sales_start,sales_end) VALUES(?,?,?,?,?,?,?,?)').bind(id,eventId,name,description,price,capacity,salesStart||null,salesEnd||null).run();
 await env.DB.prepare('INSERT INTO audit_logs(id,actor_id,action,entity_type,entity_id) VALUES(?,?,?,?,?)').bind(uuid(),access.user.id,'event_ticket_type_created','institution_event_ticket_type',id).run();
 return json({created:true,id},201);
}
export async function onRequestPatch({request,env}){
 if(!isSameOrigin(request))return error('Cross-origin request rejected.',403);
 if(!env.DB)return error('Event ticketing is unavailable.',503);
 const access=await requireRole(request,env,['admin']);if(access.response)return access.response;
 let body;try{body=await readJson(request,2048)}catch{return error('Invalid ticket type update.');}
 const id=safeString(body.id,80),status=safeString(body.status,20);
 if(!id||!['active','paused'].includes(status))return error('Choose a ticket type and a valid status.');
 const result=await env.DB.prepare('UPDATE institution_event_ticket_types SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(status,id).run();
 if(!result.meta?.changes)return error('Ticket type not found.',404);
 await env.DB.prepare('INSERT INTO audit_logs(id,actor_id,action,entity_type,entity_id) VALUES(?,?,?,?,?)').bind(uuid(),access.user.id,'event_ticket_type_'+status,'institution_event_ticket_type',id).run();
 return json({saved:true,id,status});
}
