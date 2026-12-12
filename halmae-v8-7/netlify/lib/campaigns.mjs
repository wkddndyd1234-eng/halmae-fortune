import {createHash} from 'node:crypto';
import {getStore} from '@netlify/blobs';
import {financeStore,orders} from './shared.mjs';
import {paymentConfig} from './payment-config.mjs';
import {productForOrder} from './products.mjs';
import {payappFinance,scan,summarize} from './admin-ledger.mjs';

import {browserStages} from './campaign-stages.mjs';

const pathStages=browserStages.filter(stage=>stage!=='payment_request_error');
export const stages=[...pathStages,'payment_request','payment_approved','payment_canceled','payment_request_error'];
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const slug=/^[a-z][a-z0-9_-]{0,47}$/;
export const campaignStore=()=>getStore({name:'halmae-live-campaigns',consistency:'strong'});
export function campaignEnabled(req){
 const config=paymentConfig(req);
 return process.env.CAMPAIGN_MEASUREMENT_ENABLED==='true' && config?.mode==='live' && !config.pilot;
}

export async function campaignCollectionActive(store,orderCreatedAt){
 const setting=await store.get('settings/collection',{type:'json'});
 return setting?.enabled===true && (orderCreatedAt===undefined ||
  Number.isFinite(setting.startedAt) && orderCreatedAt>=setting.startedAt);
}

export function campaign(value){
 if(!['source','medium','campaign'].every(key=>typeof value?.[key]==='string'&&slug.test(value[key]))) return null;
 const {source,medium,campaign}=value;
 return {source,medium,campaign};
}

export function campaignContext(value){
 const attribution=campaign(value?.attribution);
 if(!attribution || typeof value?.visit!=='string' || !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(value.visit)) return null;
 return {attribution,visit:value.visit};
}

const group=value=>value?[value.source,value.medium,value.campaign].join('/'):null;
const digest=value=>createHash('sha256').update(value).digest('hex');
const orderKey=orderId=>'order/'+digest(orderId);

const day=at=>Number.isFinite(at)?new Date(at+9*3600000).toISOString().slice(0,10):null;
export async function recordStage(store,context,stage,event,now=Date.now()){
 if(!browserStages.includes(stage) || !uuid.test(event??'')) return false;
 const key=['stage-v2',day(now),stage,group(context.attribution),digest(context.visit),digest(event)].join('/');
 await store.setJSON(key,true,{onlyIfNew:true});
 return true;
}

export async function linkCampaign(store,orderId,attribution,visit,now=Date.now()){
 await store.setJSON(orderKey(orderId),{attribution,createdAt:now,...(uuid.test(visit??'')?{session:digest(visit)}:{})},{onlyIfNew:true});
}

export function campaignRange(period,now=Date.now()){
 const today=day(now);
 const yesterday=day(now-86400000);
 if(period==='today') return {from:today,to:today};
 if(period==='yesterday') return {from:yesterday,to:yesterday};
 if(period==='week') return {from:day(now-6*86400000),to:today};
 if(period==='month') return {from:today.slice(0,7)+'-01',to:today};
 if(period==='all') return null;
 throw Error('Invalid campaign period');
}

export function platform(source){
 if(['instagram','ig'].includes(source)) return 'instagram';
 if(['facebook','fb','meta_facebook'].includes(source)) return 'facebook';
 if(['youtube','yt','google_youtube'].includes(source)) return 'youtube';
 if(['naver_clip','naver-clip','naverclip'].includes(source)) return 'naver_clip';
 return source==='direct'?'direct':'other';
}

export async function setSpend(store,attribution,spend){
 if(!attribution || !Number.isSafeInteger(spend) || spend<0 || spend>1_000_000_000) return false;
 await store.setJSON('spend/'+group(attribution),{attribution,spend});
 return true;
}

export async function campaignReport(store,verified,stageRecords,spendRecords,requests=[],range=null){
 const rows=new Map(), platforms=new Map();
 const make=attribution=>({attribution,events:Object.fromEntries(stages.map(stage=>[stage,0])),
  sessions:Object.fromEntries(stages.map(stage=>[stage,new Set()])),
  approved:0,gross:0,refund:0,netSales:0,spend:null});
 for(const name of ['instagram','facebook','youtube','naver_clip','direct','other']) platforms.set(name,make(name));
 const total=make(null);
 const rowFor=(map,key,attribution)=>{
  if(!map.has(key)) map.set(key,make(attribution));
  return map.get(key);
 };
 const destinations=attribution=>{
  const row=rowFor(rows,group(attribution),attribution);
  if(attribution?.source==='internal_qa') return [row];
  return [row,rowFor(platforms,platform(attribution?.source),platform(attribution?.source)),total];
 };
 const includes=date=>!range || Boolean(date && date>=range.from && date<=range.to);
 const event=(targets,stage,session)=>{
  for(const row of targets){
   row.events[stage]++;
   if(session) row.sessions[stage].add(session);
  }
 };
 const seen=new Set();
 for(const {key} of stageRecords){
  if(seen.has(key)) continue;
  seen.add(key);
  const parts=key.split('/');
  const legacy=parts[0]==='stage';
  const [,date,stage,source,medium,name,session]=legacy?[parts[0],null,...parts.slice(1)]:parts;
  const attribution=campaign({source,medium,campaign:name});
  if(attribution && browserStages.includes(stage) && includes(date)) event(destinations(attribution),stage,session);
 }
 if(!range) for(const {value} of spendRecords){
  const attribution=campaign(value?.attribution);
  if(attribution && Number.isSafeInteger(value.spend)){
   rowFor(rows,group(attribution),attribution).spend=value.spend;
  }
 }
 const approvals=[...summarize(verified).newest.values()].filter(item=>
  ['DONE','PARTIAL_CANCELED','CANCELED'].includes(item.status) &&
  Number.isFinite(Date.parse(item.approvedAt)) && productForOrder(item) &&
  Number.isSafeInteger(item.balanceAmount) && item.balanceAmount>=0 && item.balanceAmount<=item.amount);
 const requestById=new Map(requests.map(item=>[item.orderId,item]));
 const ids=[...new Set([...approvals.map(item=>item.orderId),...requestById.keys()])];
 const links=new Map();
 for(let i=0;i<ids.length;i+=12) await Promise.all(ids.slice(i,i+12).map(async id=>{
  const link=await store.get(orderKey(id),{type:'json'});
  if(link && (!link.createdAt || link.createdAt>Date.now()-90*86400000)) links.set(id,link);
 }));
 for(const item of requestById.values()){
  const link=links.get(item.orderId);
  const targets=destinations(campaign(link?.attribution));
  if(includes(day(item.createdAt)))event(targets,'payment_request',link?.session);
  if(item.status==='request-canceled' && includes(day(item.cancellationObservedAt)))event(targets,'payment_canceled',link?.session);
 }
 for(const item of approvals){
  const approved=includes(day(Date.parse(item.approvedAt)));
  const refund=!range?item.amount-item.balanceAmount:[...new Map((item.cancellations??[])
   .filter(c=>c.cancelStatus==='DONE'&&c.transactionKey&&Number.isSafeInteger(c.cancelAmount)&&includes(day(Date.parse(c.canceledAt))))
   .map(c=>[c.transactionKey,c.cancelAmount])).values()].reduce((sum,value)=>sum+value,0);
  if(!approved&&!refund) continue;
  const link=links.get(item.orderId);
  const targets=destinations(campaign(link?.attribution));
  if(approved) event(targets,'payment_approved',link?.session);
  for(const row of targets){
   if(approved){row.approved++;row.gross+=item.amount;}
   row.refund+=refund;
   row.netSales=row.gross-row.refund;
  }
 }
 const finish=row=>{
  const visitors=row.sessions.home_view;
  const converted=[...row.sessions.payment_approved].filter(id=>visitors.has(id)).length;
  return {...row,sessions:Object.fromEntries(stages.map(stage=>[stage,row.sessions[stage].size])),
   conversion:visitors.size?converted/visitors.size:null,
   dropoff:Object.fromEntries([...pathStages,'payment_request','payment_approved'].slice(1).map((stage,index)=>{
    const prior=row.sessions[pathStages[index]??'payment_request'];
    return [stage,[...prior].filter(id=>!row.sessions[stage].has(id)).length];
   })),
   estimatedContribution:row.spend===null?null:row.netSales-row.spend,
   roas:row.spend>0?row.netSales/row.spend:null};
 };
 return {rows:[...rows.values()].map(finish),platforms:[...platforms.values()].map(finish),total:finish(total)};
}

export async function loadCampaignReport(config,store,period='all'){
 const range=campaignRange(period);
 const orderStore=orders(config);
 const [dated,old,spend,current,legacy,payapp,history,collectionActive]=await Promise.all([
  listStageKeys(store,'stage-v2/'),range?{records:[],truncated:false}:listStageKeys(store,'stage/'),
  range?{records:[],truncated:false}:scan(store,'spend/'),scan(financeStore(),'finance/',10000),
  scan(orderStore,'finance/',10000),scan(orderStore,'payapp/order/',10000),
  scan(store,'aggregate/day/',4000),campaignCollectionActive(store),
 ]);
 const requests=payapp.records.filter(({key,value})=>value && key==='payapp/order/'+value.orderId &&
  /^[1-9]\d{0,19}$/.test(value.transactionId??'') && productForOrder(value)).map(({value})=>value);
 const rawCutoff=day(Date.now()-90*86400000);
 const archivedDays=new Set(history.records.map(({key})=>key.slice(-10)));
 return {...await campaignReport(store,[...legacy.records,...current.records,...payapp.records.map(payappFinance).filter(Boolean)],
  [...old.records,...dated.records.filter(({key})=>key.split('/')[1]>rawCutoff&&!archivedDays.has(key.split('/')[1]))],spend.records,requests,range),range,
  collectionActive,
  historical:history.records.filter(({key})=>!range || key.slice(-10)>=range.from && key.slice(-10)<=range.to)
   .map(({key,value})=>({date:key.slice(-10),...value})),
  truncated:[old,dated,spend,current,legacy,payapp,history].some(result=>result.truncated)};
}

async function listStageKeys(store,prefix){
 const records=[];
 for await(const {blobs} of store.list({prefix,paginate:true})){
  const remaining=100000-records.length;
  records.push(...blobs.slice(0,remaining));
  if(blobs.length>remaining) return {records,truncated:true};
 }
 return {records,truncated:false};
}
