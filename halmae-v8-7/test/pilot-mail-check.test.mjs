import assert from 'node:assert/strict';
import test from 'node:test';
import {runPilotMailCheck} from '../netlify/functions/pilot-mail-check.mjs';
import {payappFeedbackUrl} from '../netlify/functions/payment-config.mjs';

const now=Date.parse('2026-12-01T02:00:00Z');
const env={
 SITE_ID:'pilot',URL:'https://pilot.example.test',PAYAPP_PILOT_SITE_ID:'pilot',
 PAYAPP_PILOT_ORIGIN:'https://pilot.example.test',PAYMENT_LIVE_SITE_ID:'production',
 PAYMENT_LIVE_ORIGIN:'https://production.example.test',PAYMENT_RUNTIME_TIER:'payapp-pilot',
 PAYMENT_LIVE_SALES_ENABLED:'false',PAYAPP_PILOT_SALES_ENABLED:'false',
 PAYAPP_PILOT_MAIL_CHECK_UNTIL:new Date(now+600_000).toISOString(),
 PAYAPP_PILOT_MAIL_CHECK_TO:'delivered@resend.dev',
 LIVE_RECOVERY_FROM_EMAIL:'sender@example.test',LIVE_RECOVERY_RESEND_API_KEY:'synthetic-key',
};
const context={deploy:{context:'production'}};
test('pilot mail refuses preview, wrong site, sale-on, and expired or absent grants',async()=>{
 const noSend=()=>assert.fail('unexpected external mail');
 for(const values of [{SITE_ID:'production'},{PAYMENT_RUNTIME_TIER:'production'},
  {PAYAPP_PILOT_SALES_ENABLED:'true'},{PAYMENT_LIVE_SALES_ENABLED:'true'},
  {PAYAPP_PILOT_MAIL_CHECK_UNTIL:undefined},{PAYAPP_PILOT_MAIL_CHECK_UNTIL:new Date(now+1_000_000).toISOString()},
  {PAYAPP_PILOT_MAIL_CHECK_UNTIL:new Date(now-1).toISOString()},{PAYAPP_PILOT_MAIL_CHECK_TO:'bad'}]){
  assert.equal((await runPilotMailCheck({...env,...values},context,noSend,now)).status,403);
 }
 assert.equal((await runPilotMailCheck(env,{deploy:{context:'deploy-preview'}},noSend,now)).status,403);
 const jan=Date.parse('2027-01-01T00:00:00Z');
 assert.equal((await runPilotMailCheck({...env,PAYAPP_PILOT_MAIL_CHECK_UNTIL:new Date(jan+600_000).toISOString()},context,noSend,jan)).status,403);
});
test('only synthetic templates are sent, without usable tokens, with stable resend keys',async()=>{
 const sent=[];
 const transport=async(url,init)=>{
  assert.equal(url,'https://api.resend.com/emails');
  sent.push({key:init.headers['Idempotency-Key'],data:JSON.parse(init.body)});
  return new Response(null,{status:200});
 };
 for(let repeat=0;repeat<2;repeat++) assert.equal((await runPilotMailCheck(env,context,transport,now+repeat*1000)).status,200);
 assert.deepEqual(sent.slice(0,2),sent.slice(2));
 assert.notEqual(sent[0].key,sent[1].key);
 for(const {key,data} of sent){
  assert.deepEqual(data.to,['delivered@resend.dev']);
  assert.match(data.subject,/파일럿 검수/);
  assert.doesNotMatch(key,/delivered|resend.dev/);
  assert.doesNotMatch(data.text,/recovery\.html#|synthetic-key|010\d{8}/);
 }
 assert.match(sent[0].data.text,/합성 약관/);
 assert.match(sent[1].data.text,/https:\/\/example.invalid\/recovery/);
 const result=await runPilotMailCheck(env,context,async()=>new Response(null,{status:429}),now);
 assert.equal(result.status,502);
});
test('PayApp callback defaults to existing path and rejects malformed overrides',()=>{
 const origin='https://example.test';
 assert.equal(payappFeedbackUrl(origin),origin+'/.netlify/functions/payapp-feedback');
 assert.equal(payappFeedbackUrl(origin,'https://notify.example.test/payapp'),'https://notify.example.test/payapp');
 for(const invalid of ['','/relative','http://notify.example.test/payapp','https://u:p@notify.example.test/payapp',
  'https://notify.example.test/payapp?key=secret','https://notify.example.test/payapp#fragment','https://notify.example.test:8080/payapp','https://notify.example.test/']){
  assert.equal(payappFeedbackUrl(origin,invalid),null);
 }
});
