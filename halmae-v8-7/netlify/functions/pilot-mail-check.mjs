import {createHmac} from 'node:crypto';
import {mailConfig, recoveryEmail, sendRecovery} from '../lib/recovery-mail.mjs';
import {sendContractCopy} from '../lib/contract-delivery.mjs';
import {DAY, PRICE} from '../lib/payment-config.mjs';

const blocked = () => new Response(null,{status:403});
const recoveryExample = 'https://example.invalid/recovery';

// Scheduled Functions have no direct URL. The calendar trigger is always
// disarmed on its scheduled UTC day. Run now needs a short explicit grant.
export const config={schedule:'0 0 1 1 *'};

export async function runPilotMailCheck(env,context,transport,now){
 const {SITE_ID, URL, PAYMENT_RUNTIME_TIER, PAYMENT_LIVE_SITE_ID, PAYMENT_LIVE_ORIGIN,
  PAYAPP_PILOT_SITE_ID, PAYAPP_PILOT_ORIGIN, PAYMENT_LIVE_SALES_ENABLED, PAYAPP_PILOT_SALES_ENABLED,
  PAYAPP_PILOT_MAIL_CHECK_UNTIL, PAYAPP_PILOT_MAIL_CHECK_TO}=env;
 const expiry=Date.parse(PAYAPP_PILOT_MAIL_CHECK_UNTIL);
 const date=new Date(now);
 const to=recoveryEmail(PAYAPP_PILOT_MAIL_CHECK_TO);
 if(context?.deploy?.context!=='production' ||
    PAYMENT_RUNTIME_TIER!=='payapp-pilot' || !SITE_ID || SITE_ID!==PAYAPP_PILOT_SITE_ID ||
    !PAYMENT_LIVE_SITE_ID || SITE_ID===PAYMENT_LIVE_SITE_ID ||
    !PAYMENT_LIVE_ORIGIN || !PAYAPP_PILOT_ORIGIN?.startsWith('https://') ||
    PAYAPP_PILOT_ORIGIN===PAYMENT_LIVE_ORIGIN || URL?.replace(/\/$/,'')!==PAYAPP_PILOT_ORIGIN ||
    PAYMENT_LIVE_SALES_ENABLED!=='false' || PAYAPP_PILOT_SALES_ENABLED!=='false' ||
    !to || !(expiry>now && expiry-now<=15*60_000) ||
    (date.getUTCMonth()===0 && date.getUTCDate()===1)) return blocked();

 const sender=mailConfig({mode:'live',origin:'https://example.invalid',tokenSecret:'disposable-synthetic-example-only'},env);
 if(!sender) return blocked();
 const recipientKey=createHmac('sha256',sender.key).update(to).digest('hex').slice(0,24);
 const orderId='PILOT-MAIL-'+expiry+'-'+recipientKey;
 const sampleTime=expiry-15*60_000;
 const sample={orderId,purchaseExpiresAt:sampleTime+365*DAY};
 const document={...sample,amount:PRICE,approvedAt:new Date(sampleTime).toISOString(),
  product:'검수용 운명장부', seller:{name:'합성 판매자'}, delivery:'검수용 서식입니다.',
  withdrawal:'실제 거래나 청구가 없습니다.', policyOriginals:{
   terms:{text:'합성 약관'},privacy:{text:'합성 개인정보처리방침'},refund:{text:'합성 환불 기준'},
  }};
 const send=(url,init)=>{
  const payload=JSON.parse(init.body);
  payload.subject='[파일럿 검수 · 실제 결제 없음] '+payload.subject;
  payload.text=payload.text.replace(/https:\/\/example\.invalid\/recovery\.html#[^\s]+/,recoveryExample);
  return transport(url,{...init,body:JSON.stringify(payload)});
 };
 try{
  const contract=await sendContractCopy({key:sender.key,from:sender.from,to,document},send);
  if(contract.state!=='accepted') return new Response('contract: failed',{status:502});
  await sendRecovery(sender,sample,to,'pilot-recovery/'+orderId,sampleTime,send);
  return new Response('contract: accepted; recovery: accepted');
 } catch {
  return new Response('mail acceptance failed',{status:502});
 }
}

export default (_req,context)=>runPilotMailCheck(process.env,context,fetch,Date.now());
