import {browserKey,eligibleOrder,fingerprint,orderPattern,reportLink,verifiedPurchase} from './entitlement.mjs';
import {json,orders,verifyProvider} from './shared.mjs';
import {eraseCustomerOrder} from './live-privacy.mjs';
import {recoveryEmail,sendRecovery} from './recovery-mail.mjs';

const scope='payapp-recovery-enrollment-v1';
const lifetime=15*60_000;

function canEnroll(order) {
 return order.channel==='payapp-live' && Boolean(order.payappContractIdentity) &&
  !order.recoveryEmailHash && !order.recoveryEmail;
}

export async function enrollRecovery(req,input,config,mail) {
 const denied=()=>json({error:'이 구매의 복구 등록을 확인하지 못했어요. 결제한 브라우저에서 다시 시도해 주세요.'},403);
 const checking=input.action==='enrollment-status';
 const confirm=input.action==='enrollment-confirm';
 const origin=req.headers.get('origin');
 if(config.mode!=='live' || origin && origin!==config.origin) return denied();
 const claim=confirm?verifyProvider(input.token,config):null;
 const id=confirm?claim?.orderId:input.orderId;
 if(typeof id!=='string'||!orderPattern.test(id)||confirm&&claim.scope!==scope) return denied();
 const store=orders(config);
 const order=await store.get(id,{type:'json'});
 const key=browserKey(req);
 if(!eligibleOrder(order,id,config) ||
    (!confirm&&(!key||order.browserHash!==fingerprint('browser',key,config)))) return denied();
 if(!canEnroll(order)||await store.get('optout/'+id,{type:'json'})){
  return checking?json({available:false}):denied();
 }
 const purchase=await verifiedPurchase(config,store,order);
 if(!purchase) return denied();
 if(checking) return json({available:true});
 if(confirm){
  const current=await store.getWithMetadata(id,{type:'json'});
  if(!current||!canEnroll(current.data)||current.data.payappContractIdentity!==claim.contractIdentity||
     current.data.browserHash!==claim.browserHash||current.data.status!==purchase.status||
     current.data.paymentKey!==purchase.paymentKey||current.data.purchaseExpiresAt!==purchase.purchaseExpiresAt||
     claim.exp<=Date.now()||await store.get('optout/'+id,{type:'json'})) return denied();
  const link=reportLink(purchase,Date.now(),config);
  if(!link) return denied();
  const updated={...current.data,recoveryEmailHash:claim.emailHash,
   recoveryEnrollment:{consentedAt:claim.consentedAt,verifiedAt:Date.now(),version:scope}};
  const saved=await store.setJSON(id,updated,{onlyIfMatch:current.etag});
  if(!saved.modified) return denied();
  if(await store.get('optout/'+id,{type:'json'})){
   await eraseCustomerOrder(store,id,'withdraw');
   return denied();
  }
  return json(link);
 }

 const email=recoveryEmail(input.email);
 if(input.consent!==true||!email) return json({error:'이메일과 복구 등록 동의를 확인해 주세요.'},400);
 if(fingerprint('contract-email',email,config)!==purchase.payappContractIdentity){
  return json({error:'구매 계약서면을 받은 이메일을 입력해 주세요.'},400);
 }
 const now=Date.now();
 const windowEnd=(Math.floor(now/lifetime)+1)*lifetime;
 const rateKey='recovery/rate/enrollment/'+id+'/'+windowEnd;
 const rate=await store.setJSON(rateKey,{expiresAt:windowEnd},{onlyIfNew:true});
 if(!rate.modified) return json({error:'메일을 이미 요청했어요. 받은편지함을 확인하거나 잠시 뒤 다시 시도해 주세요.'},429);
 await sendRecovery(mail,purchase,email,rateKey,now,{
  scope,consentedAt:now,emailHash:fingerprint('email',email,config),
  browserHash:purchase.browserHash,contractIdentity:purchase.payappContractIdentity,
 });
 return json({accepted:true},202);
}
