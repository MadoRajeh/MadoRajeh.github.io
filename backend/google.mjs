let cached;
export function googleReady(env){try{const c=JSON.parse(env.GOOGLE_OAUTH||'{}');return Boolean(c.refresh_token&&c.client_id&&c.client_secret&&c.email?.toLowerCase()==='ahmadoo.rajeh@gmail.com');}catch{return false;}}
export async function googleRequest(env,url,options={},fetchImpl=fetch){
 if(!/^https:\/\/(gmail|sheets)\.googleapis\.com\//.test(url))throw new Error('Unsupported Google destination');
 const credentials=JSON.parse(env.GOOGLE_OAUTH||'{}');if(!googleReady(env))throw Object.assign(new Error('Email is temporarily unavailable.'),{status:503});
 if(!cached||cached.client!==credentials.client_id||cached.expires<Date.now()+60000){const r=await fetchImpl('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:credentials.client_id,client_secret:credentials.client_secret,refresh_token:credentials.refresh_token,grant_type:'refresh_token'}),signal:AbortSignal.timeout(15000)});const token=await r.json();if(!r.ok||!token.access_token)throw Object.assign(new Error('Email is temporarily unavailable.'),{status:503,definitive:true});cached={client:credentials.client_id,token:token.access_token,expires:Date.now()+token.expires_in*1000};}
 let r;try{r=await fetchImpl(url,{...options,headers:{Authorization:'Bearer '+cached.token,'Content-Type':'application/json',...options.headers},signal:AbortSignal.timeout(20000)});}catch{throw Object.assign(new Error('Google delivery was not confirmed.'),{uncertain:true});}
 const result=await r.json();if(!r.ok)throw Object.assign(new Error('Google could not complete this operation.'),{status:r.status,uncertain:r.status>=500,definitive:r.status>=400&&r.status<500});return result;
}
