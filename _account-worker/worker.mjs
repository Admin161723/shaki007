import { createRemoteJWKSet, jwtVerify } from 'jose';
import {social,run} from './social.mjs';
import {moderate,maintain} from './moderate.mjs';
import {panel} from './panel.mjs';
import {publicPage} from './web.mjs';
import { regions } from '../account/regions.js';
const SITE='https://shaki007.ir', ROOT='/api/account/', NS='acct:v1:', DAY=86400, LIFE=30*DAY;
const SID='__Host-shaki-sid', HINT='__Host-shaki-member', FLOW='__Host-shaki-flow';
const JWKS=createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'), {timeoutDuration:5000,cooldownDuration:30000,cacheMaxAge:600000});
const regionSet=new Set(regions), enc=new TextEncoder(), dec=new TextDecoder();
class Fault extends Error {constructor(status,code){super(code);this.status=status;}}
const fail=(s,c)=>{throw new Fault(s,c);};
function reply(data,status=200,cookies=[]) {
  const h=new Headers({'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store, max-age=0','Vary':'Cookie','X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin','X-Content-Type-Options':'nosniff'});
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
const plus='social:{v1}:';
async function identity(req,db,k){const sk=await sessionKey(req);if(!sk)return null;const record=await db(['GET',sk]);if(!record)return null;const s=await open(k,sk,record);if(!validKey(s.uid)||!Number.isSafeInteger(s.until)||s.until<=now())return null;const me=await mac(k,'social/member/v1:'+s.uid),[state,epoch]=await db(['HMGET',plus+'guard:'+me,'state','epoch']);if(state)fail(403,'account_disabled');if((s.epoch||0)!==Number(epoch||0))return null;return {uid:s.uid,me,epoch:Number(epoch||0),creator:s.creator===true&&await db(['GET',plus+'creator'])===me};}
const profileKey=uid=>NS+'p:'+uid;
async function view(uid,db,k,sid,creator=false){const key=profileKey(uid),v=await db(['GET',key]);return {signedIn:true,creator,tag:await mac(k,'edit:'+sid),profile:v?await open(k,key,v):null};}
function jpeg(s,w=192,h=192,max=45056){
  if(s===null)return null;
  if(typeof s!=='string'||s.length>max||s.length%4||!/^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(s))fail(422,'photo');
  let a;try{a=un64(s);}catch{fail(422,'photo');}
  if(a.length<16||a.at(-2)!==255||a.at(-1)!==217)fail(422,'photo');
  for(let i=2;i+8<a.length;){if(a[i++]!==255)break;while(a[i]===255)i++;const m=a[i++];if(m===218||m===217)break;const len=(a[i]<<8)|a[i+1];if(len<2||i+len>a.length)break;
    if(m===192||m===194){if(len<8||((a[i+3]<<8)|a[i+4])!==h||((a[i+5]<<8)|a[i+6])!==w)break;return s;}i+=len;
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
  const isWeb=key.startsWith('web/'),isAdmin=['moderation','moderation/panel'].includes(key),isStart=key==='start';if(url.origin!==SITE||!url.pathname.startsWith(ROOT)||(!isSocial&&!isWeb&&!isAdmin&&!isStart&&!Object.hasOwn(routes,key)))fail(404,'not_found');
  if((isWeb||isStart)&&req.method!=='GET'||!isWeb&&!isAdmin&&!isStart&&!isSocial&&req.method!==routes[key]) fail(405,'method');
  const write=req.method!=='GET';if(write&&req.headers.get('Origin')!==SITE)fail(403,'origin');
  config(env);const db=redis(env),k=await keys(env.ACCOUNT_KEY);
  if(isWeb)return publicPage(req,env,{db,fail,un64},key.slice(4));
  if(isSocial||isAdmin||isStart||key==='session'){const sid=readCookie(req,SID),actor=await identity(req,db,k);if(isStart||key==='session'){if(!actor)return reply({signedIn:false},200,readCookie(req,HINT)||sid?cleared():[]);const [data,space]=await Promise.all([view(actor.uid,db,k,sid,actor.creator),isStart?run(db,actor.me,'start',{uid:actor.uid,epoch:actor.epoch,feed:['home','watch'].includes(url.searchParams.get('view'))},fail):null]);if(isStart&&data.profile){data.space=space;data.space.uploads=Boolean(env.UPSTASH_BLOB_TOKEN);ctx.waitUntil(maintain(env,db,k,open,fail,3,true).catch(()=>{}));}return reply(data);}if(key==='moderation/panel'){if(req.method!=='GET')fail(405,'method');if(!actor?.creator)fail(actor?403:401,'denied');return panel();}const tag=actor&&write?await mac(k,'edit:'+sid):'';const util={ctx,db,k,actor,uid:actor?.uid,sid,tag,mac,seal,open,reply,fail,smallJSON,un64,validated,jpeg,profileKey,validKey};return isAdmin?moderate(req,env,util):social(req,env,util);}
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
    const uid=await mac(k,'google:'+payload.sub),sid=random(),sk=NS+'s:'+await digest(sid),me=await mac(k,'social/member/v1:'+uid);const [state,epoch]=await db(['HMGET',plus+'guard:'+me,'state','epoch']);if(state)fail(403,'account_disabled');let creator=false;if(payload.email_verified===true&&typeof payload.email==='string'&&/^[^@ ]+@gmail\.com$/i.test(payload.email)&&validKey(env.CREATOR_EMAIL_SHA256)&&await digest(payload.email.trim().toLowerCase())===env.CREATOR_EMAIL_SHA256){await db(['SET',plus+'creator',me,'NX']);creator=await db(['GET',plus+'creator'])===me;if(creator){await run(db,me,'founderRank',{},fail);ctx.waitUntil(maintain(env,db,k,open,fail,3).catch(()=>{}));}}const data=await view(uid,db,k,sid,creator);if(!data.profile){await db(['SET',NS+'pending:'+uid,'1','NX']);}const checked=await db(['HGET',plus+'guard:'+me,'state']);if(checked==='deleted')await db(['DEL',profileKey(uid),NS+'pending:'+uid]);if(checked)fail(403,'account_disabled');
    const old=await sessionKey(req);if(old)await db(['DEL',old]);
    if(await db(['SET',sk,await seal(k,sk,{uid,creator,epoch:Number(epoch||0),until:now()+LIFE}),'EX',String(LIFE)])!=='OK')throw Error();
    const [finalState,finalEpoch]=await db(['HMGET',plus+'guard:'+me,'state','epoch']);if(finalState||Number(finalEpoch||0)!==Number(epoch||0)){await db(['DEL',sk]);if(finalState==='deleted')await db(['DEL',NS+'pending:'+uid]);fail(403,'account_disabled');}
    return reply(data,200,[cookie(SID,sid,LIFE),cookie(HINT,'1',LIFE,false),cookie(FLOW,'',0)]);
  }
  const sid=readCookie(req,SID),tag=validKey(sid)?await mac(k,'edit:'+sid):'';
  if(tag && req.headers.get('X-Shaki-Session')!==tag)fail(409,'session_changed');
  if(key==='logout'){await smallJSON(req,128);const sk=await sessionKey(req);if(sk)await db(['DEL',sk]);return reply({signedIn:false},200,cleared());}
  const actor=await identity(req,db,k),uid=actor?.uid;if(!uid)return reply({error:'sign_in'},401,cleared());
  const profile=validated(await smallJSON(req,49000)),pk=profileKey(uid);
  const encrypted=await seal(k,pk,profile),prior=await db(['SET',pk,encrypted,'GET']);
  try{await run(db,actor.me,'syncExisting',{epoch:actor.epoch,name:profile.name,bio:profile.bio,photo:profile.photo||''},fail);}catch(e){if(e.status===403){const deleted=await db(['HGET',plus+'guard:'+actor.me,'state'])==='deleted';await db(['EVAL',"if redis.call('GET',KEYS[1])==ARGV[1] then if ARGV[2]=='' then redis.call('DEL',KEYS[1]) else redis.call('SET',KEYS[1],ARGV[2]) end end;return 1",1,pk,encrypted,deleted?'':prior||'']);}throw e;}
  await db(['DEL',NS+'pending:'+uid]);return reply({signedIn:true,creator:actor.creator,tag,profile});
}
export default {async fetch(req,env,ctx){try{return await handle(req,env,ctx);}catch(e){return e instanceof Fault?reply({error:e.message},e.status):reply({error:'unavailable'},503);}}};
