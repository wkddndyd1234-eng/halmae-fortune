import {createHash,randomBytes,scrypt,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import {allowedOperatorIp} from './ops-access.mjs';
import {adminStore} from './shared.mjs';
import {paymentConfig} from './payment-config.mjs';

const derive=promisify(scrypt);
const sha=value=>createHash('sha256').update(value).digest('hex');
const random=()=>randomBytes(32).toString('hex');
const lifetime=1800;
const hashPattern=/^[a-f0-9]{32}:[a-f0-9]{128}$/;
const mfaPattern=/^(?:[a-f0-9]{2}){20,64}$/i;
const cookieName='__Host-halmae-operator';

export function adminConfig(req,context,reportFailure){
 const env=process.env;
 const provider=paymentConfig(req);
 const live=provider?.mode==='live';
 const ip=context?.ip??'preview';
 const mfa=live?env.OPS_LIVE_TOTP_SECRET_HEX:null;
 const hash=env[live?'OPS_LIVE_PASSWORD_HASH':'OPS_PREVIEW_PASSWORD_HASH'];
 const hashValid=hashPattern.test(hash??'');
 const hashReused=hash===env.OPS_LIVE_PASSWORD_HASH && hash===env.OPS_PREVIEW_PASSWORD_HASH;
 const ipAllowed=!live||allowedOperatorIp(ip);
 const mfaValid=!live||mfaPattern.test(mfa??'');
 if(!provider || env.OPS_ADMIN_ENABLED!=='true' || !ipAllowed || !mfaValid || !hashValid || hashReused){
  if(reportFailure && env.PAYMENT_RUNTIME_TIER==='payapp-pilot'){
   const required=['OPS_ADMIN_ENABLED','OPS_LIVE_PASSWORD_HASH','OPS_LIVE_TOTP_SECRET_HEX','OPS_LIVE_ALLOWED_IPS',
    'PAYMENT_MODE','PAYMENT_PROVIDER','URL','SITE_ID','PAYAPP_PILOT_SITE_ID','PAYAPP_PILOT_ORIGIN',
    'PAYMENT_LIVE_SITE_ID','PAYMENT_LIVE_ORIGIN','PAYMENT_LIVE_APPROVED','LIVE_REPORT_TOKEN_SECRET',
    'PAYAPP_USER_ID','PAYAPP_LINK_KEY','PAYAPP_LINK_VALUE','PAYAPP_REQUEST_KEY'];
   const missing=required.filter(key=>!env[key]?.trim());
   const reasons=[];
   if(missing.length) reasons.push('RUNTIME_ENV_MISSING');
   if(!provider) reasons.push('PAYMENT_CONFIG_UNAVAILABLE');
   if(env.OPS_ADMIN_ENABLED && env.OPS_ADMIN_ENABLED!=='true') reasons.push('ADMIN_DISABLED');
   if(env.OPS_LIVE_ALLOWED_IPS?.trim() && !allowedOperatorIp(ip)) reasons.push('OPERATOR_IP_DENIED');
   if(env.OPS_LIVE_PASSWORD_HASH?.trim() && !hashPattern.test(env.OPS_LIVE_PASSWORD_HASH)){
    reasons.push('PASSWORD_HASH_FORMAT_INVALID');
   }
   if(env.OPS_LIVE_TOTP_SECRET_HEX?.trim() && !mfaPattern.test(env.OPS_LIVE_TOTP_SECRET_HEX)){
    reasons.push('TOTP_HEX_FORMAT_INVALID');
   }
   if(live && hashValid && hashReused) reasons.push('PASSWORD_HASH_REUSED');
   reportFailure({reasons,missing});
  }
  return null;
 }
 return {provider,hash,ip,mfa,store:adminStore(provider.mode)};
}

// Pilot checkout reuses the dedicated site's operator login and checks the
// trusted platform IP allowlist on every request, including a used session.
export async function pilotOperator(req,context){
 const config=adminConfig(req,context);
 return Boolean(config?.provider.pilot && await sessionFor(req,config));
}

export async function passwordMatches(input,hash){
 if(typeof input!=='string'||input.length>256) return false;
 const [salt,expected]=hash.split(':');
 const key=await derive(input,Buffer.from(salt,'hex'),64);
 return timingSafeEqual(key,Buffer.from(expected,'hex'));
}

export function cookie(value=''){
 return cookieName+'='+value+'; Path=/; Max-Age='+(value?lifetime:0)+'; Secure; HttpOnly; SameSite=Strict';
}

export async function createSession(config){
 const id=random();
 const key='session/'+sha(id);
 const session={csrf:random(),expiresAt:Date.now()+lifetime*1000,passwordVersion:sha(config.hash+config.mfa),ip:config.ip};
 await config.store.setJSON(key,session,{onlyIfNew:true});
 return {id,session};
}

export async function sessionFor(req,config){
 const id=(req.headers.get('cookie')??'').split(';').map(part=>part.trim())
  .find(part=>part.startsWith(cookieName+'='))?.slice(cookieName.length+1);
 if(!/^[a-f0-9]{64}$/.test(id??'')) return null;
 const key='session/'+sha(id);
 const session=await config.store.get(key,{type:'json'});
 return session?.expiresAt>Date.now() && session.ip===config.ip && session.passwordVersion===sha(config.hash+config.mfa)?{key,...session}:null;
}

// Fixed windows reserve individual slots atomically, including concurrent invocations.
export async function rateAllowed(store,scope,limit,interval=60_000){
 const expiresAt=(Math.floor(Date.now()/interval)+1)*interval;
 const bucket='rate/'+sha(scope)+'/'+expiresAt+'/';
 for(let i=0;i<limit;i++){
  if((await store.setJSON(bucket+i,{expiresAt},{onlyIfNew:true})).modified) return true;
 }
 return false;
}

export async function audit(store,action,outcome,orderId,reference){
 const at=new Date().toISOString();
 await store.setJSON('audit/'+at+'/'+random(),{at,action,outcome,...(orderId?{orderId}:{}),...(reference?{reference}:{})},{onlyIfNew:true});
}
