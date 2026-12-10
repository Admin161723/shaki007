import { createRemoteJWKSet, jwtVerify } from 'jose';
import { social } from './social.mjs';
import { regions } from '../account/regions.js';
const SITE='https://shaki007.ir', ROOT='/api/account/', NS='acct:v1:', DAY=86400, LIFE=30*DAY;
const SID='__Host-shaki-sid', HINT='__Host-shaki-member', FLOW='__Host-shaki-flow';
const JWKS=createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'), {timeoutDuration:5000,cooldownDuration:30000,cacheMaxAge:600000});
const regionSet=new Set(regions), enc=new TextEncoder(), dec=new TextDecoder();
class Fault extends Error {constructor(status,code){super(code);this.status=status;}}
const fail=(s,c)=>{throw new Fault(s,c);};
function reply(data,status=200,cookies=[]) {
  const h=new Headers({'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store, max-age=0','Vary':'Cookie','Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin','X-Content-Type-Options':'nosniff'});
  for(const c of cookies) h.append('Set-Cookie',c);
  return new Response(JSON.stringify(data),{headers:h,status});
}
function cookie(name,value,ttl,privateValue=true){return `${name}=${value}; Path=/; Max-Age=${ttl}; Secure; SameSite=Lax${privateValue?'; HttpOnly':''}`;}
const cleared=()=>[cookie(SID,'',0),cookie(HINT,'',0,false),cookie(FLOW,'',0)];
function readCookie(req,name){for(const part of (req.headers.get('Cookie')||'').split(';')){const p=part.trim();if(p.startsWith(name+'=')) return p.slice(name.length+1);}return '';}
const b64=a=>{let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');};
const un64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const random=()=>b64(crypto.getRandomValues(new Uint8Array(32))), digest=async s=>b64(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))));
let prevSecret, keyPromise;
function keys(secret){
  if(prevSecret!==secret){prevSecret=secret;keyPromise=(async()=>{
    const raw=un64(secret);if(raw.length!==32)throw Error();
    const base=await crypto.subtle.importKey('raw',raw,'HKDF',false,['deriveKey']);
    const derive=(label,alg,use)=>crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:enc.encode('shaki007.ir accounts v1'),info:enc.encode(label)},base,alg,false,use);
    return {mac:await derive('identifiers and login nonce',{name:'HMAC',hash:'SHA-256',length:256},['sign']),box:await derive('private records',{name:'AES-GCM',length:256},['encrypt','decrypt'])};
  })();}return keyPromise;
}
const mac=async(k,s)=>b64(new Uint8Array(await crypto.subtle.sign('HMAC',k.mac,enc.encode(s))));
async function seal(k,key,data){const iv=crypto.getRandomValues(new Uint8Array(12));const b=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(key)},k.box,enc.encode(JSON.stringify(data))));const out=new Uint8Array(12+b.length);out.set(iv);out.set(b,12);return b64(out);}
async function open(k,key,s){const a=un64(s);return JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:a.slice(0,12),additionalData:enc.encode(key)},k.box,a.slice(12))));}
async function smallJSON(req,max){
  if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('Content-Type')||''))fail(415,'json_required');
  if(!req.body||Number(req.headers.get('Content-Length'))>max)fail(413,'size');
  const rd=req.body.getReader(), chunks=[];let n=0;
  try{while(true){const {value,done}=await rd.read();if(done)break;n+=value.length;if(n>max){await rd.cancel();fail(413,'size');}chunks.push(value);}}finally{rd.releaseLock();}
  const all=new Uint8Array(n);let i=0;for(const c of chunks){all.set(c,i);i+=c.length;}
  try{const o=JSON.parse(dec.decode(all));if(!o||Array.isArray(o)||typeof o!=='object')throw Error();return o;}catch{fail(400,'invalid');}
}
function redis(env){return async command=>{
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),6000);
  try{const r=await fetch(env.UPSTASH_REDIS_REST_URL,{method:'POST',redirect:'manual',signal:ctl.signal,headers:{'Content-Type':'application/json',Authorization:'Bearer '+env.UPSTASH_REDIS_REST_TOKEN},body:JSON.stringify(command)});const j=await r.json();if(!r.ok&&!(command[0]==='EVALSHA'&&String(j.error||'').includes('NOSCRIPT')))throw Error();if(j.error||!Object.hasOwn(j,'result')){if(command[0]==='EVALSHA'&&String(j.error||'').includes('NOSCRIPT'))throw Error('social_script_missing');throw Error();}return j.result;}finally{clearTimeout(timer);}
};}
function config(env){
  if(!/^\d+(?:-[\w-]+)?\.apps\.googleusercontent\.com$/.test(env.GOOGLE_CLIENT_ID||'') || !/^https:\/\/[A-Za-z0-9.-]+\.upstash\.io\/?$/.test(env.UPSTASH_REDIS_REST_URL||'') || !env.UPSTASH_REDIS_REST_TOKEN || !/^[A-Za-z0-9+/]{43}=$/.test(env.ACCOUNT_KEY||''))fail(503,'not_configured');
}
const now=()=>Math.floor(Date.now()/1000);
const validKey=x=>typeof x==='string'&&/^[\w-]{43}$/.test(x);
async function sessionKey(req){const id=readCookie(req,SID);return validKey(id)?NS+'s:'+await digest(id):null;}
async function user(req,db,k){const sk=await sessionKey(req);if(!sk)return null;const record=await db(['GET',sk]);if(!record)return null;const s=await open(k,sk,record);return validKey(s.uid)&&Number.isSafeInteger(s.until)&&s.until>now()?s.uid:null;}
const profileKey=uid=>NS+'p:'+uid;
async function view(uid,db,k,sid){const key=profileKey(uid),v=await db(['GET',key]);return {signedIn:true,tag:await mac(k,'edit:'+sid),profile:v?await open(k,key,v):null};}
function jpeg(s){
  if(s===null)return null;
  if(typeof s!=='string'||s.length>45056||s.length%4||!/^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(s))fail(422,'photo');
  let a;try{a=un64(s);}catch{fail(422,'photo');}
  if(a.length<16||a.at(-2)!==255||a.at(-1)!==217)fail(422,'photo');
  for(let i=2;i+8<a.length;){if(a[i++]!==255)break;while(a[i]===255)i++;const m=a[i++];if(m===218||m===217)break;const len=(a[i]<<8)|a[i+1];if(len<2||i+len>a.length)break;
    if(m===192||m===194){if(len<8||((a[i+3]<<8)|a[i+4])!==192||((a[i+5]<<8)|a[i+6])!==192)break;return s;}i+=len;
  }fail(422,'photo');
}
const controls=/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u;
function validated(b){
  const name=typeof b.name==='string'?b.name.trim().normalize('NFC'):'', bio=typeof b.bio==='string'?b.bio.replace(/\r\n?/g,'\n').trim().normalize('NFC'):null;
  if(!name||[...name].length>50||/[\n\t]/.test(name)||controls.test(name)||bio===null||[...bio].length>280||controls.test(bio)||!regionSet.has(b.country))fail(422,'profile');
  return {name,bio,country:b.country,photo:jpeg(b.photo)};
}
const routes={session:'GET',begin:'POST',google:'POST',profile:'PUT',logout:'POST'};
async function handle(req,env,ctx){
  const url=new URL(req.url),key=url.pathname.slice(ROOT.length);
  const isSocial=key==='social'||key.startsWith('social/');
  if(url.origin!==SITE||!url.pathname.startsWith(ROOT)||(!isSocial&&!Object.hasOwn(routes,key)))fail(404,'not_found');
  if(!isSocial&&req.method!==routes[key]) fail(405,'method');
  const write=req.method!=='GET';if(write&&req.headers.get('Origin')!==SITE)fail(403,'origin');
  config(env);const db=redis(env),k=await keys(env.ACCOUNT_KEY);
  if(isSocial){const sid=readCookie(req,SID),uid=await user(req,db,k);const tag=uid&&write?await mac(k,'edit:'+sid):'';return social(req,env,{ctx,db,k,uid,sid,tag,view,mac,seal,open,reply,fail,smallJSON,un64});}
  if(key==='session'){const uid=await user(req,db,k);return uid?reply(await view(uid,db,k,readCookie(req,SID))):reply({signedIn:false},200,readCookie(req,HINT)||readCookie(req,SID)?cleared():[]);}
  if(key==='begin'){
    await smallJSON(req,128);const flow=`${now()}.${random()}`;
    return reply({clientId:env.GOOGLE_CLIENT_ID,nonce:await mac(k,'login:'+flow)},200,[cookie(FLOW,flow,600)]);
  }
  if(key==='google'){
    const b=await smallJSON(req,10000),flow=readCookie(req,FLOW),m=/^(\d{10})\.([\w-]{43})$/.exec(flow);
    if(!m||now()-Number(m[1])>600||Number(m[1])>now()+5||typeof b.credential!=='string'||b.credential.length>9000)fail(401,'restart_login');
    const nonce=await mac(k,'login:'+flow);let payload;
    try{({payload}=await jwtVerify(b.credential,JWKS,{algorithms:['RS256'],issuer:['accounts.google.com','https://accounts.google.com'],audience:env.GOOGLE_CLIENT_ID,requiredClaims:['iat','exp','sub','nonce'],clockTolerance:10,maxTokenAge:'10m'}));}
    catch(e){if(e?.code==='ERR_JWKS_TIMEOUT'||e?.name==='TypeError'||e?.code==='ERR_JOSE_GENERIC')throw Error();fail(401,'restart_login');}
    if(payload.nonce!==nonce||typeof payload.sub!=='string'||!payload.sub||payload.sub.length>255||payload.azp&&payload.azp!==env.GOOGLE_CLIENT_ID)fail(401,'restart_login');
    if(await db(['SET',NS+'once:'+nonce,'1','NX','EX','660'])!=='OK')fail(401,'restart_login');
    const uid=await mac(k,'google:'+payload.sub),sid=random(),data=await view(uid,db,k,sid),sk=NS+'s:'+await digest(sid);
    const old=await sessionKey(req);if(old)await db(['DEL',old]);
    if(await db(['SET',sk,await seal(k,sk,{uid,until:now()+LIFE}),'EX',String(LIFE)])!=='OK')throw Error();
    return reply(data,200,[cookie(SID,sid,LIFE),cookie(HINT,'1',LIFE,false),cookie(FLOW,'',0)]);
  }
  const sid=readCookie(req,SID),tag=validKey(sid)?await mac(k,'edit:'+sid):'';
  if(tag && req.headers.get('X-Shaki-Session')!==tag)fail(409,'session_changed');
  if(key==='logout'){await smallJSON(req,128);const sk=await sessionKey(req);if(sk)await db(['DEL',sk]);return reply({signedIn:false},200,cleared());}
  const uid=await user(req,db,k);if(!uid)return reply({error:'sign_in'},401,cleared());
  const profile=validated(await smallJSON(req,49000)),pk=profileKey(uid);
  if(await db(['SET',pk,await seal(k,pk,profile)])!=='OK')throw Error();return reply({signedIn:true,tag,profile});
}
export default {async fetch(req,env,ctx){try{return await handle(req,env,ctx);}catch(e){return e instanceof Fault?reply({error:e.message},e.status):reply({error:'unavailable'},503);}}};
