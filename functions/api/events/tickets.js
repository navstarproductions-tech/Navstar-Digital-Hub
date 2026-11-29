import { darajaReady,startStkPush } from '../../_shared/daraja.js';
import { error,isSameOrigin,json,normalizePhone,readJson,safeString,uuid } from '../../_shared/http.js';
import { rateLimited } from '../../_shared/rate-limit.js';
import { nextReference } from '../../_shared/references.js';

export async function onRequestGet({request,env}){
 if(!env.DB)return error('Event ticketing is unavailable.',503);
 const url=new URL(request.url),orderId=safeString(url.searchParams.get('orderId'),80),email=safeString(url.searchParams.get('email'),180).toLowerCase();
 if(orderId){
  if(!email)return error('Enter the purchaser email to check this order.');
  const order=await env.DB.prepare('SELECT o.id,o.buyer_name,o.buyer_email,o.quantity,o.total_amount,o.status,o.created_at,e.title AS event_title,t.name AS ticket_type,p.receipt_number AS mpesa_receipt,p.internal_receipt_number AS receipt_number FROM institution_event_ticket_orders o JOIN institution_posts e ON e.id=o.event_id JOIN institution_event_ticket_types t ON t.id=o.ticket_type_id LEFT JOIN payments p ON p.purpose=\'service\' AND p.reference_id=o.service_request_id WHERE o.id=? AND lower(o.buyer_email)=?').bind(orderId,email).first();
  if(!order)return error('Ticket order not found.',404);
  const tickets=await env.DB.prepare("SELECT ticket_code,status,checked_in_at FROM institution_event_tickets WHERE order_id=? ORDER BY created_at").bind(orderId).all();
  return json({order,tickets:tickets.results||[]});
 }
 const slug=safeString(url.searchParams.get('slug'),120);if(!slug)return error('Event link is required.');
 const event=await env.DB.prepare("SELECT id,title,slug,summary,body,venue,starts_at AS startsAt,ends_at AS endsAt FROM institution_posts WHERE slug=? AND post_type='event' AND status='published' AND audience='public'").bind(slug).first();
 if(!event)return error('Published event not found.',404);
 const ticketTypes=await env.DB.prepare(`SELECT t.id,t.name,t.description,t.price,t.capacity,
  MAX(0,t.capacity-t.sold_count-COALESCE((SELECT SUM(o.quantity) FROM institution_event_ticket_orders o WHERE o.ticket_type_id=t.id AND (o.status='paid' OR (o.status='pending' AND o.created_at>=datetime('now','-20 minutes')))),0)) AS remaining
  FROM institution_event_ticket_types t WHERE t.event_id=? AND t.status='active' AND (t.sales_start IS NULL OR datetime(t.sales_start)<=datetime('now')) AND (t.sales_end IS NULL OR datetime(t.sales_end)>=datetime('now')) ORDER BY t.price`).bind(event.id).all();
 return json({event,ticketTypes:ticketTypes.results||[]});
}
export async function onRequestPost({request,env}){
 if(!isSameOrigin(request))return error('Cross-origin request rejected.',403);
 if(!env.DB||!darajaReady(env))return error('M-Pesa event ticket payments are not configured.',503);
 if(await rateLimited(env.DB,request,'event-ticket-purchase',{maximum:5,minutes:10}))return error('Too many ticket purchase attempts. Please wait and try again.',429);
 let body;try{body=await readJson(request,4096)}catch{return error('Invalid ticket order.');}
 const ticketTypeId=safeString(body.ticketTypeId,80),buyerName=safeString(body.buyerName,120),buyerEmail=safeString(body.buyerEmail,180).toLowerCase(),phone=normalizePhone(body.phone),quantity=Number(body.quantity);
 if(!ticketTypeId||buyerName.length<2||!/^\S+@\S+\.\S+$/.test(buyerEmail)||!phone||!Number.isSafeInteger(quantity)||quantity<1||quantity>10)return error('Enter your full name, valid email, M-Pesa phone and a quantity from 1 to 10.');
 await env.DB.prepare("UPDATE institution_event_ticket_orders SET status='expired',updated_at=CURRENT_TIMESTAMP WHERE status='pending' AND created_at<datetime('now','-20 minutes')").run();
 const type=await env.DB.prepare(`SELECT t.id,t.event_id,t.name,t.price,t.capacity,t.sold_count,t.sales_start,t.sales_end,e.title AS event_title,e.slug,e.status AS event_status,e.audience
  FROM institution_event_ticket_types t JOIN institution_posts e ON e.id=t.event_id WHERE t.id=? AND t.status='active' AND e.post_type='event'`).bind(ticketTypeId).first();
 if(!type||type.event_status!=='published'||type.audience!=='public')return error('This ticket is not available for public purchase.',404);
 if(type.sales_start&&Date.parse(type.sales_start)>Date.now())return error('Ticket sales have not opened yet.',409);
 if(type.sales_end&&Date.parse(type.sales_end)<Date.now())return error('Ticket sales have closed.',409);
 const reserved=await env.DB.prepare("SELECT COALESCE(SUM(quantity),0) AS total FROM institution_event_ticket_orders WHERE ticket_type_id=? AND (status='paid' OR (status='pending' AND created_at>=datetime('now','-20 minutes')))").bind(ticketTypeId).first();
 if(Number(reserved?.total||0)+quantity>Number(type.capacity))return error('Not enough tickets remain for this ticket type.',409);
 const amount=Number(type.price)*quantity;if(!Number.isSafeInteger(amount)||amount<1||amount>150000)return error('The ticket total is outside the supported M-Pesa amount range.');
 const orderId=uuid(),serviceRequestId=uuid(),displayRef=await nextReference(env.DB,'SRV');
 await env.DB.prepare('INSERT INTO institution_event_ticket_orders(id,event_id,ticket_type_id,buyer_name,buyer_email,buyer_phone,quantity,unit_price,total_amount,status) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(orderId,type.event_id,type.id,buyerName,buyerEmail,phone,quantity,type.price,amount,'pending').run();
 const notes=JSON.stringify({eventTicketOrderId:orderId,eventTitle:type.event_title,ticketType:type.name,quantity});
 await env.DB.prepare('INSERT INTO service_requests(id,display_ref,service_id,customer_name,phone,amount,notes,status) VALUES(?,?,?,?,?,?,?,?)').bind(serviceRequestId,displayRef,'NAVSTAR-EVENT-TICKET',buyerName,phone,amount,notes,'pending').run();
 await env.DB.prepare('UPDATE institution_event_ticket_orders SET service_request_id=? WHERE id=?').bind(serviceRequestId,orderId).run();
 const paymentId=uuid();
 await env.DB.prepare('INSERT INTO payments(id,purpose,reference_id,phone,amount,display_reference) VALUES(?,?,?,?,?,?)').bind(paymentId,'service',serviceRequestId,phone,amount,displayRef).run();
 try{
  const prompt=await startStkPush(env,{phone,amount,accountReference:displayRef,description:'NAVSTAR EVENT TICKET'});
  await env.DB.prepare("UPDATE payments SET status='pending',merchant_request_id=?,checkout_request_id=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(prompt.merchantRequestId,prompt.checkoutRequestId,paymentId).run();
  return json({orderId,paymentId,reference:displayRef,amount,status:'pending',message:prompt.customerMessage},201);
 }catch(cause){
  await env.DB.batch([env.DB.prepare("UPDATE payments SET status='failed',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(paymentId),env.DB.prepare("UPDATE service_requests SET status='failed' WHERE id=?").bind(serviceRequestId),env.DB.prepare("UPDATE institution_event_ticket_orders SET status='failed',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(orderId)]);
  return error(cause instanceof Error?cause.message:'M-Pesa ticket payment could not be started.',502);
 }
}
