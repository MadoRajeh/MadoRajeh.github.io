import {createHash,createHmac,randomUUID} from 'node:crypto';
import {createChat,retrieve} from './chat.mjs';
import {createInvoices} from './invoices.mjs';
import {invoicePdf} from './invoice-document.mjs';
import {calculateInvoice} from './catalog.mjs';
import {googleReady} from './google.mjs';
const blockedRegions=new Set('AT BE BG HR CY CZ DK EE FI FR DE GR HU IS IE IT LI LV LT LU MT NL NO PL PT RO SK SI ES SE CH GB'.split(' '));
const err=(message,status=400,retryAfter=0)=>Object.assign(new Error(message),{status,retryAfter});
const configured=e=>Boolean(e.GEMINI_CONFIG&&e.GOOGLE_OAUTH&&e.TRACKING_SHEET_ID&&e.RATE_LIMIT_SECRET&&e.TURNSTILE_SITE_KEY&&e.TURNSTILE_SECRET_KEY&&!e.TURNSTILE_SITE_KEY.startsWith('1x000'));
function gemini(env){try{return JSON.parse(env.GEMINI_CONFIG||'{}');}catch{return{};}}
function cloudAllowed(request){const country=request.cf?.country;return Boolean(country&&!blockedRegions.has(country)&&country!=='XX'&&country!=='T1');}
function reply(status,body,origin,extra={}){return new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY',...(origin?{'Access-Control-Allow-Origin':origin,Vary:'Origin'}:{}),...extra}});}
async function rateLimit(request,env){const at=Date.now(),ip=request.headers.get('CF-Connecting-IP')||'unknown';const key=createHmac('sha256',env.RATE_LIMIT_SECRET).update(new Date(at).toISOString().slice(0,10)+':'+ip).digest('hex');const result=await env.DB.prepare('INSERT INTO api_requests(id,at,ip_hash) SELECT ?,?,? WHERE (SELECT COUNT(*) FROM api_requests WHERE ip_hash=? AND at>?)<60').bind(randomUUID(),at,key,key,at-60000).run();if(!result.meta.changes)throw err('Please wait a moment before trying again.',429,60);}
async function verifyChallenge(request,env,body,action){if(body.website)throw err('Request could not be verified.',400);if(typeof body.turnstileToken!=='string'||body.turnstileToken.length>4096)throw err('Please complete the quick verification.',400);let result;try{const r=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({secret:env.TURNSTILE_SECRET_KEY,response:body.turnstileToken}),signal:AbortSignal.timeout(15000)});result=await r.json();}catch{throw err('Verification is temporarily unavailable. Please try again.',503);}if(!result.success||result.hostname!==new URL(env.PUBLIC_SITE_URL).hostname||result.action!==action)throw err('Verification expired. Please try again.',400);}
function provider(env,session){const config=gemini(env);return{url:'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',model:'gemini-3.5-flash-lite',label:'Gemini 3.5 Flash-Lite',headers:{Authorization:'Bearer '+config.key,'x-goog-api-key':config.key},cloud:true,async reserve(){
 const now=Date.now(),sessionHash=createHash('sha256').update(session).digest('hex');const result=await env.DB.prepare('INSERT INTO ai_requests(id,at,session_hash) SELECT ?,?,? WHERE (SELECT COUNT(*) FROM ai_requests WHERE at>?)<20 AND (SELECT COUNT(*) FROM ai_requests WHERE at>?)<3 AND (SELECT COUNT(*) FROM ai_requests WHERE session_hash=? AND at>?)<12').bind(randomUUID(),now,sessionHash,now-86400000,now-60000,sessionHash,now-600000).run();
 if(!result.meta.changes){const rows=await env.DB.prepare('SELECT COUNT(*) n,MIN(at) oldest FROM ai_requests WHERE at>?').bind(now-60000).first();if(rows.n>=3)throw err('Please wait a moment before sending another message.',429,Math.max(1,Math.ceil((rows.oldest+60000-now)/1000)));throw err('Today’s chat allowance has been reached. Please try again later.',429);}
}};}
export default{
 async fetch(request,env){const allowedOrigin=new URL(env.PUBLIC_SITE_URL||'https://madorajeh.github.io').origin,origin=request.headers.get('Origin'),cors=origin===allowedOrigin?origin:null,url=new URL(request.url);
 try{
 if(origin&&origin!==allowedOrigin)return reply(403,{error:'Origin not allowed.'},null);
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':allowedOrigin,'Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Max-Age':'600'}});
 if(url.pathname==='/api/health'&&request.method==='GET')return reply(200,{ok:true,ready:configured(env),google:googleReady(env),engine:'hosted'},cors);
 if(url.pathname==='/api/chat/config'&&request.method==='GET')return reply(200,{provider:cloudAllowed(request)?'gemini':'reference',cloud:cloudAllowed(request),model:cloudAllowed(request)?'Gemini 3.5 Flash-Lite':'Portfolio guide',ready:configured(env),turnstileSiteKey:env.TURNSTILE_SITE_KEY||null},cors);
 if(!configured(env))throw err('This demo is temporarily unavailable. Please try again later.',503);
 if(request.method!=='POST'||origin!==allowedOrigin||!request.headers.get('Content-Type')?.startsWith('application/json'))throw err('Use the portfolio form.',405);
 if(Number(request.headers.get('Content-Length'))>18000)throw err('Request too large.',413);let bytes=0,text='';const reader=request.body?.getReader();if(!reader)throw err('Send a JSON object.');try{while(true){const chunk=await reader.read();if(chunk.done)break;bytes+=chunk.value.length;if(bytes>18000){await reader.cancel();throw err('Request too large.',413);}text+=new TextDecoder().decode(chunk.value);}}finally{reader.releaseLock();}
 let body;try{body=JSON.parse(text);if(!body||Array.isArray(body)||typeof body!=='object')throw Error();}catch{throw err('Send a JSON object.');}
 await rateLimit(request,env);const invoices=createInvoices(env);
 if(url.pathname==='/api/chat'){
  if(typeof body.message!=='string'||!body.message.trim()||body.message.length>600||!/^[a-zA-Z0-9-]{12,80}$/.test(body.session||''))throw err('Ask a portfolio question of up to 600 characters.');
  if(!cloudAllowed(request)){const source=retrieve(body.message)[0];return reply(200,{ok:true,kind:'reference',reply:source?.text||'Explore Ahmad’s CV, work samples and project approach using the links below.',sources:source?[{title:source.title,url:source.url}]:[{title:'Download CV (PDF)',url:'docs/Ahmad-Rajeh-CV.pdf'},{title:'Work samples',url:'samples.html'}]},cors);}
  if(body.cloudConsent!==true)throw err('Confirm the Google message notice to use Gemini.',412);await verifyChallenge(request,env,body,'chat');return reply(200,await createChat({getProvider:()=>provider(env,body.session)})(body),cors);
 }
 if(url.pathname==='/api/invoice/preview'){const invoice=calculateInvoice(body.items,body.tax===true);const pdf=await invoicePdf({id:'DEMO-PREVIEW',email:'Portfolio visitor',created:new Date().toISOString(),items_json:JSON.stringify(invoice)});return new Response(pdf,{headers:{'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="sample-invoice-preview.pdf"','Cache-Control':'no-store','Access-Control-Allow-Origin':allowedOrigin,'X-Content-Type-Options':'nosniff'}});}
 if(url.pathname==='/api/invoice/request'){await verifyChallenge(request,env,body,'invoice');return reply(200,await invoices.request(body),cors);}
 if(url.pathname==='/api/invoice/review')return reply(200,await invoices.review(body.token),cors);
 if(url.pathname==='/api/invoice/status')return reply(200,await invoices.status(body.token),cors);
 if(url.pathname==='/api/invoice/approve')return reply(200,await invoices.approve(body),cors);
 return reply(404,{error:'Not found.'},cors);
 }catch(error){const status=error.status>=400&&error.status<600?error.status:500;return reply(status,{error:status===500?'This step could not be completed. Please try again later.':error.message,...(error.retryAfter?{retryAfter:error.retryAfter}:{})},cors,error.retryAfter?{'Retry-After':String(error.retryAfter)}:{});}},
 async scheduled(event,env,ctx){ctx.waitUntil(createInvoices(env).maintenance());}
};
