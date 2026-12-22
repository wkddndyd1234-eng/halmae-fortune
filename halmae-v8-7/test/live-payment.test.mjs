import premiumPolicy from '../netlify/lib/policies/dalmyeong-2-2027-v1.json' with {type:'json'};
import assert from 'node:assert/strict';
import test from 'node:test';
import order from '../netlify/functions/order.mjs';
import payment from '../netlify/functions/payment.mjs';
import access from '../netlify/functions/access.mjs';
import recovery from '../netlify/functions/recovery.mjs';
import report from '../netlify/functions/report.mjs';
import webhook from '../netlify/functions/payment-webhook.mjs';
import operations from '../netlify/functions/payment-operations.mjs';
import admin from '../netlify/functions/admin.mjs';
import {createSession} from '../netlify/lib/admin-auth.mjs';
import {adminStore} from '../netlify/lib/shared.mjs';
import {policyArchive} from '../netlify/lib/contract-archive.mjs';
import pilotPrivacy from '../netlify/lib/policies/pilot-privacy.json' with {type:'json'};
import policyDocument from '../netlify/lib/policies/2026-12-04-v1.json' with {type:'json'};
import {sign} from '../netlify/lib/shared.mjs';

const origin='https://commerce.example.test';
const testOrigin='https://test-v87--halmae-fortune-v87-preview.netlify.app';
const operator='operator-local-fixture-32-or-more-characters';
const hookKey='webhook-local-fixture-32-or-more-characters';
const secret='production-local-test-fixture-signing-key';
const request=(body,{url=origin,token,cookie}={})=>new Request(url,{
 method:body?'POST':'GET',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(cookie?{Cookie:cookie}:{})},
 ...(body?{body:JSON.stringify(body)}:{}),
});
const birth={channel:'toss-live',policyVersion:policyDocument.version,immediateDelivery:true,withdrawalAcknowledged:true,termsAccepted:true,gender:'male',birthDate:'1988-10-08',consent:true,
 email:'buyer@example.test',recoveryConsent:true,checkoutAttempt:'12345678-abcd-4123-9123-0123456789ab'};

test('운영 판매 승인·호스트·키·정책·운영 인증 정보가 모두 필요하다',async()=>{
 configure();
 for(const [key,value] of [
  ['PAYMENT_RUNTIME_TIER','deploy-preview'],['PAYMENT_LIVE_SITE_ID','wrong-site'],['URL',testOrigin],['PAYMENT_LIVE_APPROVED','false'],
  ['PAYMENT_LIVE_SALES_ENABLED','false'],['TOSS_LIVE_SECRET_KEY','test_sk_dummy'],['LIVE_POLICY_VERSION','missing-version'],
  ['LIVE_REPORT_TOKEN_SECRET','short'],['LIVE_PRIVACY_URL','javascript:alert(0)'],
  ['PAYMENT_LIVE_WEBHOOK_KEY',operator],['LIVE_POLICY_APPROVED','false'],['LIVE_MAIL_ORDER_NUMBER','주소 변경 중'],['LIVE_SUPPORT_PHONE',''],['LIVE_PRIVACY_OFFICER','지정 대기'],
 ]){
  const original=process.env[key];
  process.env[key]=value;
  assert.equal((await (await payment(request())).json()).enabled,false,key);
  assert.equal((await order(request(birth))).status,503,key);
  process.env[key]=original;
 }
 assert.equal((await (await payment(request(null,{url:testOrigin}))).json()).enabled,false);
 const runtime=await (await payment(request())).json();
 assert.equal(runtime.enabled,true);
 assert.equal(runtime.paymentMode,'live');
 assert.equal(Object.hasOwn(runtime,'adminPreview'),false);
 assert.equal((await admin(request(),{ip:'198.51.100.10'})).status,503);
});

function configure(){
 Object.assign(process.env,{
  OPS_LIVE_ALLOWED_IPS:'192.0.2.7',PAYMENT_REFUNDS_APPROVED:'true',LIVE_MERCHANT_DISCLOSURES_APPROVED:'true',LIVE_SUPPORT_PHONE:'02-0000-0000',
  LIVE_MAIL_ORDER_NUMBER:'2026-가상시-0000',LIVE_PRIVACY_OFFICER:'가상 검증',LIVE_POLICY_APPROVED:'true',LIVE_POLICY_VERSION:policyDocument.version,PAYMENT_MODE:'live',PAYMENT_RUNTIME_TIER:'production',SITE_ID:'fixture-site',PAYMENT_LIVE_SITE_ID:'fixture-site',TOSS_LIVE_MERCHANT_ID:'merchant-fixture',URL:origin,PAYMENT_LIVE_ORIGIN:origin,
  PAYMENT_LIVE_APPROVED:'true',PAYMENT_LIVE_SALES_ENABLED:'true',
  TOSS_LIVE_CLIENT_KEY:'live_ck_dummy',TOSS_LIVE_SECRET_KEY:'live_sk_dummy',
  LIVE_RECOVERY_RESEND_API_KEY:'mock-live-mail',LIVE_RECOVERY_FROM_EMAIL:'sender@example.test',
  LIVE_REPORT_TOKEN_SECRET:secret,REPORT_TOKEN_SECRET:'test-local-fixture-separate-signing-key',
  PAYMENT_LIVE_WEBHOOK_KEY:hookKey,PAYMENT_LIVE_OPERATOR_TOKEN:operator,
  LIVE_TERMS_URL:policyDocument.terms.url,LIVE_PRIVACY_URL:policyDocument.privacy.url,LIVE_REFUND_URL:policyDocument.refund.url,
  LIVE_POLICY_ARCHIVE_JSON:'invalid legacy value',
  NETLIFY_BLOBS_CONTEXT:Buffer.from(JSON.stringify({siteID:'local',edgeURL:'https://blob.example.test',uncachedEdgeURL:'https://blob.example.test',token:'fixture'})).toString('base64'),
 });
 birth.policyDigest=policyArchive(JSON.stringify(policyDocument),birth.policyVersion,{
  terms:process.env.LIVE_TERMS_URL,privacy:process.env.LIVE_PRIVACY_URL,refund:process.env.LIVE_REFUND_URL,
 }).digest;
}

test('운영 주문 재시도, 승인 응답 유실, 정산 기록, 결제 취소와 365일 열람을 격리한다',async t=>{
 configure();
 const previousCampaignSetting=process.env.CAMPAIGN_MEASUREMENT_ENABLED;
 process.env.CAMPAIGN_MEASUREMENT_ENABLED='true';
 t.after(()=>{
  if(previousCampaignSetting===undefined) delete process.env.CAMPAIGN_MEASUREMENT_ENABLED;
  else process.env.CAMPAIGN_MEASUREMENT_ENABLED=previousCampaignSetting;
 });
 const records=new Map(),approvals=[],refunds=[],mails=[];
 records.set('/local/halmae-live-campaigns/settings/collection',{enabled:true,startedAt:0});
 let provider;
 let failApproval=true;
 t.mock.method(globalThis,'fetch',async (url,options)=>{
  const endpoint=new URL(url);
  if(endpoint.hostname==='blob.example.test'){
   const key=decodeURIComponent(endpoint.pathname).replace('/site:','/');
   assert.match(key,/halmae-(live-(orders|finance|campaigns)|admin-live)/);
   const verb=options.method;
   if(verb==='delete'){records.delete(key);return new Response(null,{status:200});}
   if(verb==='put'){
    if(new Headers(options.headers).get('if-none-match')==='*' && records.has(key)) return new Response(null,{status:412});
    records.set(key,JSON.parse(options.body));return new Response(null,{status:200});
   }
   return records.has(key)?Response.json(records.get(key)):new Response(null,{status:404});
  }
  if(endpoint.hostname==='api.resend.com'){
   assert.equal(options.headers.Authorization,'Bearer mock-live-mail');
   mails.push({key:options.headers['Idempotency-Key'],...JSON.parse(options.body)});
   if(mails.length===1) return new Response(null,{status:503});
   return Response.json({id:'fixture-mail'});
  }
  assert.equal(endpoint.hostname,'api.tosspayments.com');
  assert.equal(options.headers.Authorization,'Basic '+Buffer.from('live_sk_dummy:').toString('base64'));
  if(endpoint.pathname.endsWith('/confirm')){
   approvals.push(options.headers['Idempotency-Key']);
   const {orderId,paymentKey,amount}=JSON.parse(options.body);
   assert.equal(amount,24900);
   provider={mId:'merchant-fixture',orderId,paymentKey,totalAmount:amount,balanceAmount:amount,currency:'KRW',method:'카드',
    approvedAt:new Date().toISOString(),status:'DONE',lastTransactionKey:'approval-transaction'};
   if(failApproval){failApproval=false;throw Error('local simulated lost response');}
  }
  if(endpoint.pathname.endsWith('/cancel')){
   refunds.push(options.headers['Idempotency-Key']);
   assert.equal(JSON.parse(options.body).cancelReason,'고객 요청');
   provider={...provider,status:'CANCELED',balanceAmount:0,lastTransactionKey:'cancel-transaction',
    cancels:[{transactionKey:'cancel-transaction',cancelAmount:24900,cancelStatus:'DONE'}]};
  }
  return provider?Response.json(provider):new Response(null,{status:404});
 });
 assert.equal((await order(request({...birth,immediateDelivery:false}))).status,400);
 assert.equal((await order(request({...birth,termsAccepted:false}))).status,400);
 assert.equal((await order(request({...birth,withdrawalAcknowledged:false}))).status,400);
 assert.equal((await order(request({...birth,policyVersion:'old-version'}))).status,400);
 assert.equal((await order(request({...birth,policyDigest:'old-digest'}))).status,400);
 const attribution={source:'naver',medium:'cpc',campaign:'newyear_2027'};
 const visit='12345678-abcd-4123-9123-0123456789ab';
 const tagged={...birth,campaignContext:{attribution:{...attribution,email:birth.email},visit}};
 const attempts=await Promise.all([order(request(tagged)),order(request(tagged))]);
 assert.ok(attempts.every(response=>response.ok));
 const cookie=attempts[0].headers.get('set-cookie').split(';')[0];
 const [first,second]=await Promise.all(attempts.map(response=>response.json()));
 const tags=[...records].filter(([key])=>key.includes('/halmae-live-campaigns/order/'));
 assert.equal(tags.length,1);
 assert.deepEqual(tags[0][1].attribution,attribution);
 assert.match(tags[0][1].session,/^[a-f0-9]{64}$/);
 const contractInput={action:'contract',orderId:first.orderId};
 assert.equal((await access(request(contractInput,{cookie}))).status,404);
 assert.equal(first.orderId,second.orderId);
 assert.equal(first.checkoutToken,second.checkoutToken);
 assert.equal((await order(request({...birth,birthDate:'1992-01-21'}))).status,409);
 assert.equal((await order(request({...birth,channel:'toss-test'}))).status,503);
 assert.equal((await order(request({...birth,channel:'admin-demo'}))).status,403);
 assert.equal((await order(request({...birth,email:undefined,recoveryConsent:false},{cookie}))).status,200);
 assert.equal((await order(request({...birth,email:'different@example.test'},{cookie}))).status,409);
 const call={orderId:first.orderId,paymentKey:'live-fixture-payment',amount:24900};
 assert.equal((await payment(request({...call,amount:1},{token:first.checkoutToken}))).status,400);
 const cross=sign({orderId:first.orderId,scope:'toss-live-checkout',exp:Date.now()+30_000});
 assert.equal((await payment(request(call,{token:cross}))).status,403);
 assert.equal((await payment(request(call,{token:first.checkoutToken}))).status,500);
 const resume=await order(request(birth,{cookie}));
 assert.equal((await resume.json()).paymentAlreadyApproved,true);
 const paid=await (await payment(request(call,{token:first.checkoutToken}))).json();
 assert.equal(paid.paymentMode,'live');
 assert.equal(paid.contractAvailable,true);
 assert.equal((await access(request(contractInput))).status,403);
 const contractResponse=await access(request(contractInput,{cookie}));
 assert.equal(contractResponse.headers.get('cache-control'),'no-store');
 const contract=await contractResponse.json();
 assert.equal(contract.policyVersion,birth.policyVersion);
 assert.equal(contract.policyAcceptance.withdrawalAcknowledged,true);
 assert.equal(contract.policyAcceptance.digest,birth.policyDigest);
 assert.ok(Number.isFinite(Date.parse(contract.policyAcceptance.acceptedAt)));
 assert.equal(contract.amount,24900);
 assert.equal(contract.orderId,first.orderId);
 assert.equal(contract.currency,'KRW');
 assert.equal(contract.approvedAt,provider.approvedAt);
 assert.equal(contract.purchaseExpiresAt,Date.parse(contract.approvedAt)+365*24*60*60*1000);
 assert.match(contract.product,/달명의 운명장부.*14편.*2027년.*12편/);
 assert.match(contract.delivery,/365일/);
 assert.match(contract.withdrawal,/청약철회·환불/);
 for(const field of ['name','representative','registration','address','email','phone','mailOrderNumber']){
  assert.equal(typeof contract.seller[field],'string',field);
  assert.ok(contract.seller[field].trim(),field);
 }
 assert.deepEqual(Object.keys(contract.policies).sort(),['privacy','refund','terms']);
 assert.equal(contract.purchaseExpiresAt,paid.purchaseExpiresAt);
 assert.doesNotMatch(JSON.stringify(contract),/1988-10-08|live-fixture-payment|recoveryEmailHash|browserHash|checkoutToken/);
 const originalTermsUrl=process.env.LIVE_TERMS_URL;
 process.env.LIVE_TERMS_URL='https://policy.example.test/next-terms';
 assert.equal((await (await access(request(contractInput,{cookie}))).json()).policies.terms,originalTermsUrl);
 process.env.LIVE_TERMS_URL=originalTermsUrl;
 assert.equal(paid.purchaseExpiresAt,Date.parse(provider.approvedAt)+365*86400000);
 assert.equal(approvals.length,1);
 assert.equal((await report(request(null,{token:paid.token,url:testOrigin}))).status,403);

 process.env.PAYMENT_LIVE_SALES_ENABLED='false';
 assert.equal((await order(request(birth))).status,503);
 assert.equal((await access(request({orderId:first.orderId},{cookie}))).status,200);
 const open=await report(request(null,{token:paid.token}));
 assert.equal(open.status,200);
 assert.equal((await open.json()).chapters.length,26);
 const archiveVersion=process.env.LIVE_POLICY_VERSION;
 process.env.LIVE_POLICY_VERSION='unavailable-version';
 assert.equal((await report(request(null,{token:paid.token}))).status,200);
 assert.equal((await access(request(contractInput,{cookie}))).status,200);
 process.env.LIVE_POLICY_VERSION=archiveVersion;
 const disclosure=process.env.LIVE_MAIL_ORDER_NUMBER;
 delete process.env.LIVE_MAIL_ORDER_NUMBER;
 assert.equal((await report(request(null,{token:paid.token}))).status,200);
 process.env.LIVE_MAIL_ORDER_NUMBER=disclosure;
 const original=provider;
 provider={...original,mId:'other-merchant'};
 assert.equal((await report(request(null,{token:paid.token}))).status,403);
 provider=original;
 const recoveryInput={action:'request',orderId:first.orderId,email:birth.email};
 assert.equal((await recovery(request(recoveryInput))).status,202);
 assert.equal(mails.length,2);
 assert.deepEqual(mails[0],mails[1]);
 assert.deepEqual(mails[0].to,[birth.email]);
 const recoveryToken=mails[0].text.split('#').at(-1);
 const exchange=()=>recovery(request({action:'exchange',token:recoveryToken}));
 const exchanged=await exchange();
 assert.equal(exchanged.status,200);
 assert.equal((await exchanged.json()).paymentMode,'live');
 assert.equal((await exchange()).status,403);
 const event={eventType:'PAYMENT_STATUS_CHANGED',data:{orderId:first.orderId,paymentKey:call.paymentKey,status:'CANCELED'}};
 const hookUrl=origin+'/?key='+hookKey;
 assert.equal((await webhook(request(event))).status,403);
 assert.equal((await webhook(request(event,{url:hookUrl}))).status,200);
 assert.equal((await report(request(null,{token:paid.token}))).status,200); // body cannot revoke
 assert.equal((await webhook(request({...event,data:{...event.data,paymentKey:'different'}},{url:hookUrl}))).status,503);
 const refund={action:'refund',orderId:first.orderId,reason:'고객 요청'};
 assert.equal((await operations(request(refund))).status,403);
 delete process.env.PAYMENT_REFUNDS_APPROVED;
 assert.equal((await operations(request(refund,{token:operator}),{ip:'192.0.2.7'})).status,403);
 assert.equal(refunds.length,0);
 process.env.PAYMENT_REFUNDS_APPROVED='true';
 assert.equal((await operations(request(refund,{token:operator}),{ip:'192.0.2.7'})).status,200);
 assert.equal((await operations(request(refund,{token:operator}),{ip:'192.0.2.7'})).status,200);
 assert.equal(refunds.length,1);
 assert.equal((await webhook(request(event,{url:hookUrl}))).status,200);
 process.env.PAYMENT_WEBHOOK_PUBLIC='true';
 process.env.PAYMENT_WEBHOOK_ALLOWED_IPS='192.0.2.12';
 assert.equal((await webhook(request(event),{ip:'192.0.2.111'})).status,403);
 assert.equal((await webhook(request(event,{url:hookUrl}),{ip:'192.0.2.12'})).status,400);
 assert.equal((await webhook(request(event),{ip:'192.0.2.12'})).status,200);
 delete process.env.PAYMENT_WEBHOOK_PUBLIC;
 assert.equal((await report(request(null,{token:paid.token}))).status,403);
 assert.equal((await access(request({orderId:first.orderId},{cookie}))).status,403);
 assert.deepEqual(await (await access(request(contractInput,{cookie}))).json(),contract);
 const finance=[...records].filter(([key])=>key.includes('/finance/')).map(([,value])=>value);
 assert.deepEqual(finance.map(row=>row.status),['DONE','CANCELED']);
 assert.equal(finance[0].policyAcceptance.version,birth.policyVersion);
 assert.equal(finance.at(-1).transactionKey,'cancel-transaction');
 assert.doesNotMatch(JSON.stringify(finance),/1988-10-08|고객 요청/);
 const hash='a'.repeat(32)+':'+'b'.repeat(128);
 const mfa='cd'.repeat(20);
 Object.assign(process.env,{OPS_ADMIN_ENABLED:'true',OPS_LIVE_PASSWORD_HASH:hash,OPS_LIVE_TOTP_SECRET_HEX:mfa});
 const ip='192.0.2.7';
 const {id,session}=await createSession({store:adminStore('live'),hash,ip,mfa});
 const reissue={action:'contract-reissue',orderId:first.orderId,confirmation:first.orderId,identityVerified:true,reference:'CASE-test01'};
 const sendReissue=(body,csrf=session.csrf)=>admin(new Request(origin,{method:'POST',headers:{
  Cookie:'__Host-halmae-operator='+id,Origin:origin,'Content-Type':'application/json','X-CSRF-Token':csrf
 },body:JSON.stringify(body)}),{ip});
 assert.equal((await sendReissue(reissue,'invalid')).status,403);
 assert.equal((await sendReissue({...reissue,identityVerified:false})).status,403);
 assert.equal((await sendReissue({...reissue,confirmation:'different'})).status,403);
 const orderRecord=[...records.keys()].find(key=>key.endsWith('/halmae-live-orders/'+first.orderId));
 assert.ok(records.delete(orderRecord));
 assert.equal((await access(request(contractInput,{cookie}))).status,403);
 assert.deepEqual(await (await sendReissue(reissue)).json(),contract);
 assert.equal(contract.policyOriginals.terms.text,policyDocument.terms.text);
 const reissueAudit=[...records.values()].find(record=>record.action==='contract-reissue');
 assert.equal(reissueAudit.reference,reissue.reference);
 assert.doesNotMatch(JSON.stringify(reissueAudit),/buyer@example|live-fixture-payment/);
});

test('운영 모의 부분 취소는 별도 거래에서 잔액과 무관하게 장부 권한을 차단한다',async t=>{
 configure();
 const records=new Map();
 let provider;
 t.mock.method(globalThis,'fetch',async (url,options)=>{
  const target=new URL(url);
  if(target.hostname==='blob.example.test'){
   const path=decodeURIComponent(target.pathname);
   if(options.method==='put'){
    if(new Headers(options.headers).get('if-none-match')==='*'&&records.has(path)) return new Response(null,{status:412});
    records.set(path,JSON.parse(options.body));return new Response(null,{status:200});
   }
   return records.has(path)?Response.json(records.get(path)):new Response(null,{status:404});
  }
  assert.equal(target.hostname,'api.tosspayments.com');
  if(target.pathname.endsWith('/confirm')){
   provider={...JSON.parse(options.body),mId:'merchant-fixture',currency:'KRW',method:'카드',status:'DONE',
    approvedAt:new Date().toISOString(),totalAmount:24900,balanceAmount:24900};
  }
  return provider?Response.json(provider):new Response(null,{status:404});
 });
 const ordered=await order(request({...birth,recoveryConsent:false}));
 assert.equal(ordered.status,200);
 const cookie=ordered.headers.get('set-cookie').split(';')[0];
 const {orderId,checkoutToken}=await ordered.json();
 const result=await payment(request({orderId,paymentKey:'mock-partial',amount:24900},{token:checkoutToken}));
 assert.equal(result.status,200);
 const {token}=await result.json();
 assert.equal((await report(request(null,{token}))).status,200);
 provider={...provider,status:'PARTIAL_CANCELED',balanceAmount:24900};
 assert.equal((await report(request(null,{token}))).status,403);
 assert.equal((await access(request({orderId},{cookie}))).status,403);
 assert.equal((await access(request({orderId,action:'contract'},{cookie}))).status,200);
});

for(const [tier,cancelBeforeApproval,premium] of [['production',false],['production',false,true],['payapp-pilot',false],['production',true],['payapp-pilot',true]]){
test(`페이앱 ${tier}${premium?' 18,900원 20장':''}: ${cancelBeforeApproval?'미승인 요청취소 후 재주문':'주문, 통지, 계약서면, 복구, 부분 취소와 판매 중단'}`,async t=>{
 const pilot=tier==='payapp-pilot';
 const amount=premium?18900:24900;
 const count=premium?20:26;
 const expectedPolicy=premium?premiumPolicy:policyDocument;
 configure();
 Object.assign(process.env,{PAYMENT_PROVIDER:'payapp',PAYAPP_OPERATION_APPROVED:'true',PAYAPP_USER_ID:'fixture-user',
  PAYAPP_LINK_KEY:'fixture-link',PAYAPP_LINK_VALUE:'fixture-value',PAYAPP_REQUEST_KEY:'fixture-request',
  PAYAPP_CONTRACT_EMAIL_KEY:'84'.repeat(32),LIVE_MAIL_ORDER_AUTHORITY:'가상시'});
 t.after(()=>{for(const k of ['PAYMENT_PROVIDER','PAYAPP_OPERATION_APPROVED','PAYAPP_USER_ID','PAYAPP_LINK_KEY','PAYAPP_LINK_VALUE',
  'PAYAPP_REQUEST_KEY','PAYAPP_CONTRACT_EMAIL_KEY','LIVE_MAIL_ORDER_AUTHORITY']) delete process.env[k];});
 const {default:feedback}=await import('../netlify/functions/payapp-feedback.mjs');
 const {createHash,scryptSync}=await import('node:crypto');
 const records=new Map(),mails=[];
 let reference, requests=0, loseResponse=false, limitRecovery=false, acceptContract=false;
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  const endpoint=new URL(url);
  if(endpoint.hostname==='blob.example.test'){
   const key=decodeURIComponent(endpoint.pathname), old=records.get(key);
   if(options.method==='delete'){records.delete(key);return new Response(null);}
   if(options.method==='put'){
    const headers=new Headers(options.headers);
    if(headers.get('if-none-match')==='*'&&old||headers.get('if-match')&&headers.get('if-match')!==old?.etag) return new Response(null,{status:412});
    records.set(key,{data:JSON.parse(options.body),etag:'fixture-'+Math.random()});
    return new Response(null);
   }
   return old?Response.json(old.data,{headers:{etag:old.etag}}):new Response(null,{status:404});
  }
  if(endpoint.hostname==='api.payapp.kr'){
   requests++;
   reference=options.body.get('var2');
   if(loseResponse) throw Error('fixture lost provider response');
   assert.equal(options.body.get('price'),String(amount));
   return new Response('state=1&mul_no='+ (requests===1?'121':'131') +'&payurl=https%3A%2F%2Fpayapp.kr%2Ffixture');
  }
  assert.equal(endpoint.hostname,'api.resend.com');
  const mail=JSON.parse(options.body);
  mails.push(mail);
  return mail.subject.includes('계약서면')?(acceptContract?Response.json({id:'mock-contract'}):new Response(null,{status:503})):limitRecovery?new Response(null,{status:429}):Response.json({id:'mock-recovery'});
 });
 const details={...birth,channel:'payapp-live',paymentPhone:'01000000000',contractEmail:'contract@example.test',payappProvisionAccepted:true};
 const context={ip:'192.0.2.7'};
 let operatorCookie;
 const purchaseRequest=(body,{cookie=operatorCookie,source=origin}={})=>new Request(origin,{
  method:body?'POST':'GET',headers:{...(source?{origin:source}:{}),...(cookie?{cookie}:{}),
   ...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),
 });
 const startPurchase=body=>order(purchaseRequest(body),context);
 const checkoutState=()=>payment(purchaseRequest(),context);
 if(premium){
  Object.assign(process.env,{
   DALMYEONG_PRODUCT_VERSION:'dalmyeong-2-2027',DALMYEONG_V2_RELEASE_APPROVED:'false',LIVE_POLICY_VERSION:premiumPolicy.version,
   LIVE_TERMS_URL:premiumPolicy.terms.url,LIVE_PRIVACY_URL:premiumPolicy.privacy.url,LIVE_REFUND_URL:premiumPolicy.refund.url,
  });
  t.after(()=>{delete process.env.DALMYEONG_PRODUCT_VERSION;delete process.env.DALMYEONG_V2_RELEASE_APPROVED;});
  assert.equal((await (await checkoutState()).json()).enabled,false);
  process.env.DALMYEONG_V2_RELEASE_APPROVED='true';
  const state=await (await checkoutState()).json();
  assert.equal(state.product.amount,amount);
  assert.equal(state.product.chapters,count);
  Object.assign(details,{productVersion:state.product.version,policyVersion:state.policyVersion,policyDigest:state.policyDigest,
    amount,name:'민준',relationship:'partnered'});
  assert.equal((await startPurchase({...details,amount:24900})).status,400);
  assert.equal((await startPurchase({...details,productVersion:'legacy'})).status,400);
  const {default:preview}=await import('../netlify/functions/premium-preview.mjs');
  const previewResult=await preview(purchaseRequest({...details,name:'민준'}));
  assert.equal(previewResult.status,200);
  const publicPreview=await previewResult.json();
  assert.equal(publicPreview.free.length,1);
  assert.equal(publicPreview.teasers.length,20);
  assert.equal(publicPreview.chapters,undefined);
  assert.equal(publicPreview.preview,undefined);
  process.env.PAYMENT_LIVE_SALES_ENABLED='false';
  try{
   assert.equal((await preview(purchaseRequest({...details,name:'민준'}))).status,200);
   const paused=await (await checkoutState()).json();
   assert.equal(paused.enabled,false);
   assert.deepEqual([paused.product.amount,paused.product.chapters,paused.product.days],[18900,20,365]);
   assert.equal(paused.policyDigest,undefined);
   assert.equal((await startPurchase(details)).status,503);
  }finally{process.env.PAYMENT_LIVE_SALES_ENABLED='true';}

 }
 if(pilot){
  const password='fixture-pilot-password';
  const salt='18'.repeat(16),mfa='f1'.repeat(20);
  Object.assign(process.env,{
   PAYMENT_RUNTIME_TIER:tier,PAYMENT_LIVE_ORIGIN:'https://public.example.test',
   SITE_ID:'pilot-fixture-site',PAYAPP_PILOT_SITE_ID:'pilot-fixture-site',PAYAPP_PILOT_ORIGIN:origin,
   PAYMENT_LIVE_SALES_ENABLED:'false',PAYAPP_PILOT_SALES_ENABLED:'true',OPS_ADMIN_ENABLED:'true',
   OPS_LIVE_PASSWORD_HASH:salt+':'+scryptSync(password,Buffer.from(salt,'hex'),64).toString('hex'),
   OPS_LIVE_TOTP_SECRET_HEX:mfa,
  });
  t.after(()=>{for(const key of ['PAYAPP_PILOT_SITE_ID','PAYAPP_PILOT_ORIGIN','PAYAPP_PILOT_SALES_ENABLED',
    'OPS_ADMIN_ENABLED','OPS_LIVE_PASSWORD_HASH','OPS_LIVE_TOTP_SECRET_HEX'])delete process.env[key];});
  const warnings=t.mock.method(console,'warn',()=>{});
  try{
   const cases=[
    ['OPS_LIVE_PASSWORD_HASH','fixture-private-hash','PASSWORD_HASH_FORMAT_INVALID',[]],
    ['OPS_LIVE_TOTP_SECRET_HEX','fixture-private-totp','TOTP_HEX_FORMAT_INVALID',[]],
    ['OPS_LIVE_PASSWORD_HASH',undefined,'RUNTIME_ENV_MISSING',['OPS_LIVE_PASSWORD_HASH']],
    ['OPS_LIVE_TOTP_SECRET_HEX',undefined,'RUNTIME_ENV_MISSING',['OPS_LIVE_TOTP_SECRET_HEX']],
    ['PAYAPP_LINK_KEY',undefined,'RUNTIME_ENV_MISSING',['PAYAPP_LINK_KEY']],
    [null,null,'OPERATOR_IP_DENIED',[]],
   ];
   for(const [key,value,reason,missing] of cases){
    const original=key?process.env[key]:undefined;
    if(key){if(value===undefined) delete process.env[key]; else process.env[key]=value;}
    try{
     const response=await admin(purchaseRequest({action:'login',password,code:'987654'}),key?context:{ip:'198.51.100.10'});
     assert.equal(response.status,503);
     assert.deepEqual(await response.json(),{error:'운영 화면이 비활성화되어 있습니다.'});
     const [event,log]=warnings.mock.calls.at(-1).arguments;
     assert.equal(event,'pilot_admin_config_rejected');
     assert.deepEqual(JSON.parse(log),{
      reasons:key==='PAYAPP_LINK_KEY'?[reason,'PAYMENT_CONFIG_UNAVAILABLE']:[reason],missing,
     });
    }finally{if(key) process.env[key]=original;}
   }
   assert.equal(warnings.mock.callCount(),cases.length);
  }finally{warnings.mock.restore();}
  const {totpCode}=await import('../netlify/lib/ops-access.mjs');
  const originalStatus=pilotPrivacy.status;
  t.after(()=>{pilotPrivacy.status=originalStatus; delete process.env.PAYAPP_PILOT_POLICY_APPROVED;});
  process.env.PAYAPP_PILOT_POLICY_APPROVED='true';
  pilotPrivacy.status='draft';
  assert.equal((await startPurchase(details)).status,503);
  pilotPrivacy.status='approved';
  assert.equal((await (await checkoutState()).json()).enabled,false);
  assert.equal((await startPurchase(details)).status,403);
  const auth=await admin(purchaseRequest({action:'login',password,
    code:totpCode(Buffer.from(mfa,'hex'),Math.floor(Date.now()/30_000))}),context);
  assert.equal(auth.status,200);
  const header=auth.headers.get('set-cookie');
  assert.match(header,/Secure; HttpOnly; SameSite=Strict/);
  operatorCookie=header.split(';')[0];
  process.env.PAYAPP_PILOT_POLICY_APPROVED='false';
  assert.equal((await (await checkoutState()).json()).enabled,false);
  process.env.PAYAPP_PILOT_POLICY_APPROVED='true';
  process.env.LIVE_POLICY_APPROVED='false';
  const pilotState=await (await checkoutState()).json();
  assert.equal(pilotState.enabled,true);
  assert.equal(pilotState.legal.privacy,origin+'/pilot-privacy.html');
  assert.equal(pilotState.policyVersion,pilotPrivacy.version);
  Object.assign(details,{policyVersion:pilotState.policyVersion,policyDigest:pilotState.policyDigest});
  assert.equal((await order(purchaseRequest(details),{ip:'198.51.100.10'})).status,403);
  assert.equal((await order(purchaseRequest(details,{source:null}),context)).status,403);
  assert.equal((await order(purchaseRequest(details,{source:'https://other.example.test'}),context)).status,403);
  assert.equal((await order(purchaseRequest(details,{cookie:'__Host-halmae-operator='+'1'.repeat(64)}),context)).status,403);
  for(const [key,value] of [['OPS_LIVE_ALLOWED_IPS',''],['OPS_ADMIN_ENABLED','false'],
    ['PAYAPP_PILOT_SITE_ID','fixture-site'],['PAYAPP_PILOT_ORIGIN','https://public.example.test'],
    ['PAYMENT_RUNTIME_TIER','production'],['PAYMENT_LIVE_SALES_ENABLED','true']]){
   const original=process.env[key];
   process.env[key]=value;
   assert.equal((await (await checkoutState()).json()).enabled,false,key);
   assert.ok([403,503].includes((await startPurchase(details)).status),key);
   process.env[key]=original;
  }
  const expired=t.mock.method(Date,'now',()=>new Date().getTime()+31*60_000);
  try{assert.equal((await startPurchase(details)).status,403);}
  finally{expired.mock.restore();}
  assert.equal(requests,0);
 }
 const recordsBeforeConsent=records.size;
 assert.equal((await startPurchase({...details,payappProvisionAccepted:undefined})).status,400);
 assert.equal((await startPurchase({...details,payappProvisionAccepted:false})).status,400);
 assert.equal(records.size,recordsBeforeConsent);
 assert.equal(requests,0);
 const created=await startPurchase(details);
 assert.equal(created.status,200,await created.clone().text());
 const cookie=created.headers.get('set-cookie').split(';')[0];
 const {orderId,checkoutUrl}=await created.json();
 assert.equal(checkoutUrl,'https://payapp.kr/fixture');
 assert.equal((await startPurchase(details)).status,200);
 assert.equal(requests,1);
 const accessOrder=(cookieValue=cookie)=>access(request({orderId},{cookie:cookieValue}));
 assert.equal((await accessOrder()).status,403);
 const local=new Date(Date.now()+9*3600_000).toISOString().slice(0,19);
 const responsedate=local.replace(/\D/g,'');
 const notify=changes=>feedback(new Request(origin+'/.netlify/functions/payapp-feedback',{method:'POST',body:new URLSearchParams({
  userid:'fixture-user',linkkey:'fixture-link',linkval:'fixture-value',responsedate,
  hash:createHash('sha256').update('fixture-user'+responsedate+'fixture-request').digest('hex'),
  price:String(amount),var1:orderId,var2:reference,mul_no:'121',pay_state:'4',pay_type:'1',pay_date:local.replace('T',' '),...changes,
 })}));
 if(cancelBeforeApproval){
  const next={...details,checkoutAttempt:'12345678-abcd-4123-9123-0123456789aa'};
  const another={...details,checkoutAttempt:'12345678-abcd-4123-9123-0123456789ab'};
  if(pilot) assert.equal((await startPurchase(next)).status,409);
  assert.equal((await notify({pay_state:'8',hash:'invalid'})).status,409);
  if(pilot) assert.equal((await startPurchase(next)).status,409);
  assert.equal(await (await notify({pay_state:'8'})).text(),'SUCCESS');
  assert.equal((await startPurchase(details)).status,409);
  if(pilot){
   const results=await Promise.all([startPurchase(next),startPurchase(another)]);
   assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
  }else{
   assert.equal((await startPurchase(next)).status,200);
  }
  assert.equal(requests,2);
  assert.equal(mails.length,0);
  assert.ok([...records.values()].some(({data})=>data.orderId===orderId && data.status==='request-canceled'));
  assert.ok([...records.values()].some(({data})=>data.orderId===orderId && data.policyAcceptance?.payappProvisionAccepted===true));
  assert.equal((await accessOrder()).status,403);
  if(!pilot){
   assert.equal((await startPurchase(next)).status,200);
   assert.equal(requests,2);
   // An explicitly distinct order is allowed in production even while next is pending.
   const independent=await startPurchase({...details,checkoutAttempt:'12345678-abcd-4123-9123-0123456789ac'});
   assert.equal(independent.status,200);
   const independentId=(await independent.json()).orderId;
   assert.equal(requests,3);
   assert.equal([...records.values()].filter(({data})=>data.checkoutUrl && data.status==='pending').length,2);
   assert.notEqual(independentId,orderId);
  }
  return;
 }
 assert.equal((await notify({hash:'invalid'})).status,409);
 assert.equal((await notify({price:'1'})).status,409);
 assert.equal(await (await notify({})).text(),'SUCCESS');
 assert.equal(await (await notify({})).text(),'SUCCESS');
 assert.equal(mails.length,2);
 assert.deepEqual(mails[0].to,['contract@example.test']);
 assert.equal(mails[0].from,'할매의 운명방 <sender@example.test>');
 assert.equal(mails[0].reply_to,'valueseeker123@naver.com');
 assert.ok(mails[0].text.includes('https://halmae.jector.kr/payment-result.html'));
 assert.ok(mails[0].text.includes('https://halmae.jector.kr/recovery.html'));
 assert.doesNotMatch(mails[0].text,/1988-10-08|01000000000|buyer@example\.test|checkoutToken|recoveryEmailHash/);
 assert.ok([...records.values()].some(({data})=>data.state==='customer-support'&&data.receipt==='unverified'));
 const wrong='__Host-halmae-preview='+'2'.repeat(64);
 assert.equal((await accessOrder(wrong)).status,403);
 const approval=await (await accessOrder()).json();
 assert.equal((await (await report(request(null,{token:approval.token}))).json()).chapters.length,count);
 const doc=await access(request({orderId,action:'contract'},{cookie}));
 const document=await doc.json();
 assert.equal(document.amount,amount);
 assert.equal(document.policyAcceptance.termsAccepted,true);
 assert.equal(document.policyAcceptance.payappProvisionAccepted,true);
 assert.equal(document.policyAcceptance.immediateDelivery,true);
 assert.equal(document.policyAcceptance.withdrawalAcknowledged,true);
 assert.equal(document.policyAcceptance.digest,details.policyDigest);
 assert.equal(document.policyOriginals.terms.text,expectedPolicy.terms.text);
 assert.equal(document.policyOriginals.privacy.text,pilot?pilotPrivacy.text:expectedPolicy.privacy.text);
 assert.equal(document.policyOriginals.refund.text,expectedPolicy.refund.text);
 assert.equal((await recovery(request({orderId,action:'request',email:birth.email}))).status,202);
 assert.equal(mails.at(-1).from,'할매의 운명방 <sender@example.test>');
 assert.equal(mails.at(-1).reply_to,'valueseeker123@naver.com');
 assert.doesNotMatch(mails.at(-1).text,/1988-10-08|01000000000|contract@example\.test|checkoutToken|recoveryEmailHash/);
 const token=mails.at(-1).text.split('#').at(-1);
 const recoveryClock=Date.now;
 const nextWindow=(Math.floor(recoveryClock()/900000)+1)*900000+1;
 const clock=t.mock.method(Date,'now',()=>nextWindow);
 try{
  limitRecovery=true;
  const count=mails.length;
  assert.equal((await recovery(request({orderId,action:'request',email:birth.email}))).status,202);
  assert.equal(mails.length,count+1);
  assert.equal((await recovery(request({orderId,action:'request',email:birth.email}))).status,202);
  assert.equal(mails.length,count+1);
  assert.equal((await accessOrder()).status,200);
 }finally{clock.mock.restore();limitRecovery=false;}
 assert.equal((await recovery(request({action:'exchange',token}))).status,200);
 assert.equal(await (await notify({pay_state:'70',orig_mul_no:'121',orig_price:String(amount),mul_no:'122',price:'1000'})).text(),'SUCCESS');
 assert.equal((await accessOrder()).status,200);
 assert.equal((await report(request(null,{token:approval.token}))).status,200);
 const secondPartial={pay_state:'71',orig_mul_no:'121',orig_price:String(amount),mul_no:'123',price:'1000'};
 assert.equal(await (await notify(secondPartial)).text(),'SUCCESS');
 assert.equal(await (await notify(secondPartial)).text(),'SUCCESS');
 assert.equal((await accessOrder()).status,200);
 const finalPartial={...secondPartial,mul_no:'124',price:String(amount-2000)};
 assert.equal(await (await notify(finalPartial)).text(),'SUCCESS');
 assert.equal((await accessOrder()).status,403);
 assert.equal((await report(request(null,{token:approval.token}))).status,403);
 assert.equal(await (await notify({pay_state:'9'})).text(),'SUCCESS');
 assert.equal((await accessOrder()).status,403);
 assert.equal((await report(request(null,{token:approval.token}))).status,403);
 assert.equal((await access(request({orderId,action:'contract'},{cookie}))).status,200);
 if(pilot){
  assert.equal((await startPurchase({...details,checkoutAttempt:'12345678-abcd-4123-9123-0123456789aa'})).status,409);
  assert.equal(requests,1);
  const session=await (await admin(purchaseRequest(),context)).json();
  const archivedCustomer=[...records.keys()].find(key=>key.endsWith('/'+orderId) && !key.includes('/payapp/'));
  assert.ok(archivedCustomer);
  records.delete(archivedCustomer);
  assert.equal((await access(request({orderId:orderId},{cookie:cookie}))).status,403);
  const reissue=await admin(new Request(origin,{
   method:'POST',headers:{origin,cookie:operatorCookie,'x-csrf-token':session.csrf,'content-type':'application/json'},
   body:JSON.stringify({action:'contract-reissue',orderId:orderId,confirmation:orderId,identityVerified:true,reference:'CASE-fixture-ops'}),
  }),context);
  assert.equal(reissue.status,200);
  const archivedDocument=await reissue.json();
  assert.equal(archivedDocument.amount,24900);
  assert.equal(archivedDocument.policyAcceptance.digest,details.policyDigest);
  assert.equal(archivedDocument.policyAcceptance.payappProvisionAccepted,true);
  assert.equal(archivedDocument.policyOriginals.terms.text,expectedPolicy.terms.text);
  assert.ok(!Object.hasOwn(archivedDocument,'birthDate'));
  return;
 }
 loseResponse=true;
 const lost={...details,checkoutAttempt:'12345678-abcd-4123-9123-0123456789aa'};
 const uncertain=await startPurchase(lost);
 assert.equal(uncertain.status,503);
 const lostId=(await uncertain.json()).orderId;
 assert.equal((await startPurchase(lost)).status,409);
 assert.equal(requests,2);
 const reconciled=await operations(request({action:'reconcile',orderId:lostId},{token:operator}),{ip:'192.0.2.7'});
 assert.equal((await reconciled.json()).manualReconciliation,true);
 for(const changes of [{var2:'incorrect'},{hash:'incorrect'},{price:'1'},{pay_state:'10'}]){
  assert.equal((await notify({var1:lostId,mul_no:'131',pay_state:'8',...changes})).status,409);
 }
 assert.equal((await startPurchase(lost)).status,409);
 assert.equal(requests,2);
 assert.equal(await (await notify({var1:lostId,mul_no:'131',pay_state:'8'})).text(),'SUCCESS');
 const canceledAttempt=await startPurchase(lost);
 assert.equal(canceledAttempt.status,409);
 assert.equal((await canceledAttempt.json()).restartCheckout,true);
 assert.equal(requests,2);
 loseResponse=false;
 acceptContract=true;
 const withoutRecovery=await startPurchase({...details,checkoutAttempt:'12345678-abcd-4123-9123-0123456789ac',
   recoveryConsent:false,contractEmail:'statement-only@example.test'});
 assert.equal(withoutRecovery.status,200);
 const ownBrowser=withoutRecovery.headers.get('set-cookie').split(';')[0];
 const secondOrder=(await withoutRecovery.json()).orderId;
 const countBeforeApproval=mails.length;
 const requestsBeforeStop=requests;
 const salesSwitch=pilot?'PAYAPP_PILOT_SALES_ENABLED':'PAYMENT_LIVE_SALES_ENABLED';
 process.env[salesSwitch]='false';
 t.after(()=>{delete process.env[salesSwitch];});
 assert.equal((await (await checkoutState()).json()).enabled,false);
 assert.equal((await startPurchase({...details,checkoutAttempt:'12345678-abcd-4123-9123-0123456789ad'})).status,503);
 assert.equal(requests,requestsBeforeStop);
 assert.equal(await (await notify({var1:secondOrder,mul_no:'131'})).text(),'SUCCESS');
 assert.equal(await (await notify({var1:secondOrder,mul_no:'131'})).text(),'SUCCESS');
 assert.equal(mails.length,countBeforeApproval+1);
 assert.deepEqual(mails.at(-1).to,['statement-only@example.test']);
 assert.ok([...records.values()].some(({data})=>data.state==='api-accepted'&&data.receipt==='unverified'));
 assert.equal((await access(request({orderId:secondOrder},{cookie:ownBrowser}))).status,200);
 assert.equal((await access(request({orderId:secondOrder}))).status,403);
 assert.equal((await recovery(request({orderId:secondOrder,action:'request',email:'statement-only@example.test'}))).status,202);
 assert.equal(mails.length,countBeforeApproval+1);

 const purchase=await (await access(request({orderId:secondOrder},{cookie:ownBrowser}))).json();
 const accessCheck=request(null,{token:purchase.token,url:origin+'/.netlify/functions/report?access=1'});
 const status=await report(accessCheck);
 assert.equal(status.status,200);
 assert.deepEqual(await status.json(),{
   orderId:secondOrder,purchaseExpiresAt:purchase.purchaseExpiresAt,paymentMode:'live',contractAvailable:true,
 });
 assert.ok(!records.has('delivery/'+secondOrder));
 assert.ok(!records.has('first-delivery/'+secondOrder));
 assert.equal((await report(request(null,{url:accessCheck.url}))).status,403);
 assert.equal((await (await report(request(null,{token:purchase.token}))).json()).chapters.length,count);
 const savedRecords=structuredClone(records);
 records.clear();
 assert.equal((await access(request({orderId:secondOrder},{cookie:ownBrowser}))).status,403);
 for(const [key,value] of savedRecords) records.set(key,value);
 const restored=await (await access(request({orderId:secondOrder},{cookie:ownBrowser}))).json();
 const restoredBook=await (await report(request(null,{token:restored.token}))).json();
 assert.equal(restoredBook.chapters.length,count);
 assert.equal(restoredBook.meta.birthDate,birth.birthDate);
 assert.equal((await (await access(request({orderId:secondOrder,action:'contract'},{cookie:ownBrowser}))).json()).amount,amount);
 if(premium){
  const send=(action,fields={},browser=ownBrowser)=>recovery(request({action,orderId:secondOrder,...fields},{cookie:browser}));
  const fields={email:'statement-only@example.test',consent:true};
  const beforeEnrollment=mails.length;
  assert.deepEqual(await (await send('enrollment-status')).json(),{available:true});
  assert.equal((await send('enrollment-start',fields,null)).status,403);
  assert.equal((await send('enrollment-start',{...fields,consent:false})).status,400);
  assert.equal((await send('enrollment-start',{...fields,email:'different@example.test'})).status,400);
  assert.equal(mails.length,beforeEnrollment);
  assert.equal((await send('enrollment-start',fields)).status,202);
  assert.equal((await send('enrollment-start',fields)).status,429);
  assert.equal(mails.length,beforeEnrollment+1);
  assert.deepEqual(mails.at(-1).to,[fields.email]);
  assert.ok(![...records.values()].find(({data})=>data.orderId===secondOrder&&data.browserHash)?.data.recoveryEmailHash);
  const token=mails.at(-1).text.split('#enroll:').at(-1);
  assert.equal((await send('exchange',{token},null)).status,403);
  assert.equal((await send('enrollment-confirm',{token:token+'x'},null)).status,403);
  assert.equal((await send('enrollment-confirm',{token},null)).status,200);
  assert.equal((await send('enrollment-confirm',{token},null)).status,403);
  assert.deepEqual(await (await send('enrollment-status')).json(),{available:false});
  const registered=[...records.values()].find(({data})=>data.orderId===secondOrder&&data.browserHash).data;
  assert.equal(registered.amount,amount);
  assert.equal(registered.purchaseExpiresAt,purchase.purchaseExpiresAt);
  assert.equal(registered.paymentKey,'131');
  assert.ok(registered.recoveryEmailHash);
  assert.ok(registered.recoveryEnrollment.consentedAt<=registered.recoveryEnrollment.verifiedAt);
  assert.equal(registered.recoveryEmail,undefined);
  assert.equal((await send('request',{email:fields.email},null)).status,202);
  const recoveryToken=mails.at(-1).text.split('#').at(-1);
  const recovered=await (await send('exchange',{token:recoveryToken},null)).json();
  assert.equal((await (await report(request(null,{token:recovered.token}))).json()).chapters.length,count);
 }


});
}

test('두 장부 상품은 승인과 환불을 합산하되 상품별 금액과 열람 원고를 고정한다',async()=>{
 const {payappFinance,summarize}=await import('../netlify/lib/admin-ledger.mjs');
 const {buildFortuneReport}=await import('../netlify/lib/fortune-report.mjs');
 const {RELEASE_MANUSCRIPT_VERSION}=await import('../netlify/lib/dalmyeong-release-copy.mjs');
 const {PREMIUM_VERSION}=await import('../netlify/lib/products.mjs');
 const legacy={...birth,amount:24900,orderId:'HM-01234567-abcd-abcd-abcd-0123456789ab',name:'기존 검수',
  manuscriptVersion:RELEASE_MANUSCRIPT_VERSION,approvedAt:'2026-12-10T11:00:00Z',status:'approved',transactionId:'121'};
 const premium={...legacy,amount:18900,orderId:'HM-01234567-abcd-abcd-abcd-0123456789ac',
  productVersion:PREMIUM_VERSION,status:'canceled',transactionId:'122'};
 const project=value=>payappFinance({key:'payapp/order/'+value.orderId,value});
 assert.equal(project({...premium,productVersion:undefined}),null);
 assert.equal(project({...premium,amount:24900}),null);
 const totals=summarize([project(legacy),project(premium),project(premium)]);
 assert.equal(totals.totals.count,2);
 assert.equal(totals.totals.gross,43800);
 assert.equal(totals.totals.refund,18900);
 assert.equal(totals.products.legacy.net,24900);
 assert.equal(totals.products[PREMIUM_VERSION].net,0);
 assert.equal(buildFortuneReport(legacy).chapters.length,26);
 assert.equal(buildFortuneReport(premium).chapters.length,20);
});
