import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {getStore} from '@netlify/blobs';
import {payappFinance,scan} from '../netlify/lib/admin-ledger.mjs';
import {campaign, campaignContext, campaignRange, campaignReport, linkCampaign, recordStage, setSpend} from '../netlify/lib/campaigns.mjs';

const attribution={source:'naver',medium:'cpc',campaign:'newyear_2027'};

function fixtureStore(name){
 const records=new Map();
 const edgeURL='https://campaign-blobs.example.test';
 return getStore({name,siteID:'fixture',token:'fixture',edgeURL,fetch:async(input,options)=>{
  const url=new URL(input);
  assert.equal(url.origin,edgeURL);
  const [,site,store,...parts]=decodeURIComponent(url.pathname).split('/');
  assert.equal(site,'fixture');
  assert.equal(store,'site:'+name);
  const key=parts.join('/');
  if(options.method==='put'){
   if(new Headers(options.headers).get('if-none-match')==='*'&&records.has(key)){
    return new Response(null,{status:412});
   }
   records.set(key,options.body);
   return new Response(null,{status:200});
  }
  assert.equal(options.method,'get');
  if(!key){
   const prefix=url.searchParams.get('prefix')??'';
   const blobs=[...records.keys()].filter(item=>item.startsWith(prefix)).map(key=>({key,etag:'fixture'}));
   return Response.json({blobs,directories:[]});
  }
  return records.has(key)?new Response(records.get(key)):new Response(null,{status:404});
 }});
}

test('campaign storage allows just campaign fields and deduplicates stages on retry',async()=>{
 const store=fixtureStore('campaign-stage-fixture');
 const context=campaignContext({attribution:{...attribution,email:'hidden@example.com'},visit:randomUUID(),birthDate:'1992-01-21'});
 assert.deepEqual(context.attribution,attribution);
 assert.equal(campaign({...attribution,campaign:'hidden@example.com'}),null);
 assert.equal(campaignContext({attribution,visit:'not-an-id'}),null);
 const event=randomUUID();
 await Promise.all([recordStage(store,context,'reading_start',event),recordStage(store,context,'reading_start',event)]);
 assert.equal(await recordStage(store,context,'payment_approved'),false);
 await recordStage(store,context,'reading_complete',randomUUID());
 const {records}=await scan(store);
 assert.equal(records.length,2);
 assert.ok(records.every(row=>row.value===true&&row.key.includes('/naver/cpc/newyear_2027/')));
 assert.ok(records.every(row=>!row.key.includes(context.visit)));
});

test('campaign revenue counts a verified order once and reflects partial and full refunds',async()=>{
 const store=fixtureStore('campaign-finance-fixture');
 const orderId='fixture-order';
 await linkCampaign(store,orderId,attribution);
 await linkCampaign(store,orderId,{...attribution,campaign:'different'});
 assert.equal(await setSpend(store,attribution,-1),false);
 assert.equal(await setSpend(store,attribution,5000),true);
 const spend=(await scan(store,'spend/')).records;
 const order={orderId,status:'DONE',amount:39900,balanceAmount:39900,approvedAt:'2026-11-25T12:00:00Z'};
 const approved={value:order};
 const partial={value:{...order,status:'PARTIAL_CANCELED',balanceAmount:29900}};
 const full={value:{...order,status:'CANCELED',balanceAmount:0}};
 const {rows:[row]}=await campaignReport(store,[approved,approved,partial,approved],[],spend);
 assert.deepEqual([row.approved,row.gross,row.refund,row.netSales,row.spend,row.estimatedContribution],
  [1,39900,10000,29900,5000,24900]);
 const {rows:[refunded]}=await campaignReport(store,[full,partial,approved],[],spend);
 assert.deepEqual([refunded.approved,refunded.refund,refunded.estimatedContribution],[1,39900,-5000]);
 const {rows:[unattributed]}=await campaignReport(store,[{value:{...order,orderId:'old-order'}},
  {value:{...order,orderId:'pending-order',status:'IN_PROGRESS'}}],[],[]);
 assert.deepEqual([unattributed.attribution,unattributed.approved,unattributed.spend],[null,1,null]);
});


test('periods use Korean dates and count repeated events and attributed sessions separately',async()=>{
 const store=fixtureStore('campaign-funnel-fixture');
 const visit=randomUUID();
 const context={attribution:{...attribution,source:'instagram'},visit};
 const now=Date.parse('2026-12-06T15:00:00Z');
 await recordStage(store,context,'home_view',randomUUID(),now);
 await recordStage(store,context,'home_view',randomUUID(),now);
 await recordStage(store,context,'preview_view',randomUUID(),now-86400000);
 await linkCampaign(store,'new-order',context.attribution,visit);
 const approved=(orderId)=>({value:{orderId,status:'DONE',amount:24900,balanceAmount:24900,approvedAt:new Date(now).toISOString()}});
 const {records}=await scan(store,'stage-v2/');
 const report=await campaignReport(store,[approved('new-order'),approved('new-order'),approved('existing-order')],
  records,[],[{orderId:'new-order',createdAt:now}],campaignRange('today',now));
 assert.equal(report.total.events.home_view,2);
 assert.equal(report.total.sessions.home_view,1);
 assert.equal(report.total.events.preview_view,0);
 assert.equal(report.total.events.payment_request,1);
 assert.equal(report.total.events.payment_approved,2);
 assert.equal(report.total.sessions.payment_approved,1);
 assert.equal(report.total.conversion,1);
 assert.equal(report.rows.find(row=>row.attribution===null).gross,24900);
 assert.equal(report.platforms.find(row=>row.attribution==='instagram').gross,24900);
 assert.equal(campaignRange('week',now).from,'2026-12-01');
});


test('verified PayApp snapshots report a partial refund on its Korean processing date',async()=>{
 const store=fixtureStore('campaign-payapp-fixture');
 const orderId='HM-12345678-abcd-4123-9123-0123456789ab';
 const key='payapp/order/'+orderId;
 const value={orderId,transactionId:'123',status:'partial',amount:24900,approvedAt:'2026-12-05T10:48:41Z',
  partialCancellations:[{transactionId:'124',amount:4900,observedAt:Date.parse('2026-12-06T15:00:00Z')}]};
 const payment=payappFinance({key,value});
 const report=await campaignReport(store,[payment,payment],[],[],[],campaignRange('today',Date.parse('2026-12-06T15:00:00Z')));
 assert.deepEqual([report.total.approved,report.total.gross,report.total.refund,report.total.netSales],[0,0,4900,-4900]);
 assert.equal(report.rows[0].attribution,null);
});

test('analytics expiry keeps an anonymous checkpoint, is retry-safe, and leaves legal data alone',async()=>{
 const {pruneCampaignRecords}=await import('../netlify/lib/campaign-retention.mjs');
 const day='2026-09-01';
 const records=new Map();
 for(let i=0;i<5;i++){
  const hash=String(i).repeat(64);
  records.set('stage-v2/'+day+'/home_view/instagram/social/test/'+hash+'/'+hash,true);
 }
 records.set('stage-v2/'+day+'/preview_view/instagram/social/test/'+'0'.repeat(64)+'/'+'0'.repeat(64),true);
 const fresh='stage-v2/2026-12-06/home_view/direct/none/unassigned/'+'0'.repeat(64)+'/'+'0'.repeat(64);
 records.set(fresh,true);
 records.set('order/'+'a'.repeat(64),{createdAt:Date.parse('2026-09-01T00:00:00Z')});
 records.set('finance/fixture',{amount:24900});
 records.set('contract/fixture',{saved:true});
 const store={
  get:async key=>records.get(key),
  setJSON:async(key,value)=>{if(!records.has(key)) records.set(key,value);},
  delete:async key=>{if(key.includes('/preview_view/')) throw Error('temporary deletion failure');records.delete(key);},
  async *list({prefix}){yield {blobs:[...records.keys()].filter(key=>key.startsWith(prefix)).map(key=>({key}))};},
 };
 const now=Date.parse('2026-12-07T00:00:00Z');
 await assert.rejects(pruneCampaignRecords(store,now),/temporary/);
 const key='aggregate/day/'+day;
 const archived=records.get(key);
 assert.deepEqual(archived,{statistics:{home_view:{events:5,sessions:5}}});
 store.delete=async key=>records.delete(key);
 await pruneCampaignRecords(store,now);
 assert.deepEqual(records.get(key),archived);
 assert.deepEqual([...records.keys()].sort(),[key,fresh,'finance/fixture','contract/fixture'].sort());
});

test('collection defaults off and earlier orders cannot acquire campaign credit',async()=>{
 const {campaignCollectionActive}=await import('../netlify/lib/campaigns.mjs');
 const store=fixtureStore('collection-switch-fixture');
 assert.equal(await campaignCollectionActive(store),false);
 await store.setJSON('settings/collection',{enabled:true,startedAt:100});
 assert.equal(await campaignCollectionActive(store),true);
 assert.equal(await campaignCollectionActive(store,99),false);
 assert.equal(await campaignCollectionActive(store,100),true);
 await store.setJSON('settings/collection',{enabled:false,startedAt:100});
 assert.equal(await campaignCollectionActive(store,100),false);
});

test('free reading and unconfirmed requests are separate from provider-confirmed cancellations',async()=>{
 const store=fixtureStore('campaign-outcomes-fixture');
 const context=campaignContext({attribution,visit:randomUUID()});
 const now=Date.now();
 for(const stage of ['reading_complete','reading_view','payment_request_error']){
  assert.equal(await recordStage(store,context,stage,randomUUID(),now),true);
 }
 assert.equal(await recordStage(store,context,'payment_canceled',randomUUID(),now),false);
 await linkCampaign(store,'fixture-canceled',attribution,context.visit,now);
 const request={orderId:'fixture-canceled',createdAt:now,cancellationObservedAt:now,status:'request-canceled'};
 const {records}=await scan(store,'stage-v2/');
 const {total}=await campaignReport(store,[],records,[],[request,request]);
 assert.equal(total.events.reading_view,1);
 assert.equal(total.events.payment_request,1);
 assert.equal(total.events.payment_canceled,1);
 assert.equal(total.events.payment_request_error,1);
 assert.equal(total.events.payment_approved,0);
 assert.equal(total.gross,0);
 assert.equal(total.dropoff.payment_canceled,undefined);
});

test('internal QA survives storage and remains separate through the eight conversion stages',async()=>{
 const store=fixtureStore('dalmyeong-cutover-fixture');
 const qa={source:'internal_qa',medium:'qa',campaign:'dalmyeong2_cutover_20261212'};
 const visit=randomUUID();
 const browserStages=['home_view','reading_start','reading_complete','reading_view','purchase_click','checkout_view'];
 const now=Date.parse('2026-12-12T03:00:00Z');
 for(const stage of browserStages){
  assert.equal(await recordStage(store,{attribution:qa,visit},stage,randomUUID(),now),true);
 }
 await recordStage(store,{attribution,visit:randomUUID()},'home_view',randomUUID(),now);
 const orderId='qa-order';
 await linkCampaign(store,orderId,qa,visit,now);
 const {records}=await scan(store,'stage-v2/');
 const approval={value:{orderId,productVersion:'dalmyeong-2-2027',status:'DONE',amount:18900,balanceAmount:18900,approvedAt:new Date(now).toISOString()}};
 const {rows,total}=await campaignReport(store,[approval,approval],records,[],[{orderId,createdAt:now}],campaignRange('today',now));
 const qaRow=rows.find(row=>row.attribution?.source==='internal_qa');
 for(const stage of [...browserStages,'payment_request','payment_approved']){
  assert.equal(qaRow.events[stage],1,stage);
  assert.equal(qaRow.sessions[stage],1,stage);
 }
 assert.equal(qaRow.gross,18900);
 assert.equal(total.events.home_view,1);
 assert.equal(total.events.payment_approved,0);
 assert.equal(total.gross,0);
 assert.equal(rows.find(row=>row.attribution?.source==='naver').gross,0);
});
