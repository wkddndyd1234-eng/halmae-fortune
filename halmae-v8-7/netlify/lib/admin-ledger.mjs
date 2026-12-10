import {orderPattern} from './entitlement.mjs';
import {productForOrder} from './products.mjs';
import {financeStore,orders} from './shared.mjs';

export async function scan(store,prefix='',limit=1000){
 const records=[];
 let truncated=false;
 for await(const page of store.list({prefix,paginate:true})){
  const keys=page.blobs.slice(0,limit-records.length);
  truncated=keys.length<page.blobs.length;
  for(let i=0;i<keys.length;i+=12){
   records.push(...await Promise.all(keys.slice(i,i+12).map(async({key})=>({key,value:await store.get(key,{type:'json'})}))));
  }
  if(truncated) break;
 }
 return {records,truncated};
}

export function safeOrder(order){
 return {orderId:order.orderId,status:order.status,amount:order.amount,productVersion:productForOrder(order)?.version??null,createdAt:order.createdAt,
  approvedAt:order.approvedAt??null,purchaseExpiresAt:order.purchaseExpiresAt??null,
  recoveryAvailable:Boolean(order.recoveryEmailHash||order.recoveryEmail),
  issuance:order.reportState??(order.status.endsWith('-paid')?'awaiting-first-opening':'pending')};
}

// Project only the PayApp records written by authenticated feedback.
export function payappFinance({key,value}){
 if(!value || key!=='payapp/order/'+value.orderId || !orderPattern.test(value.orderId) ||
    !['approved','partial','canceled'].includes(value.status) ||
    !/^[1-9]\d{0,19}$/.test(value.transactionId??'') || !productForOrder(value) ||
    !Number.isFinite(Date.parse(value.approvedAt))) return null;
 const partials=new Map();
 for(const part of value.partialCancellations??(value.partialCancellation?[value.partialCancellation]:[])){
  if(part && /^[1-9]\d{0,19}$/.test(part.transactionId??'') && part.transactionId!==value.transactionId &&
     Number.isSafeInteger(part.amount) && part.amount>0) partials.set(part.transactionId,part);
 }
 const cancellations=[...partials.values()].map(part=>({
  transactionKey:'payapp:'+part.transactionId,cancelAmount:part.amount,cancelStatus:'DONE',
  canceledAt:Number.isFinite(part.observedAt)?new Date(part.observedAt).toISOString():null,
 }));
 const partialAmount=cancellations.reduce((total,item)=>total+item.cancelAmount,0);
 if(partialAmount>value.amount) return null;
 if(value.status==='canceled' && partialAmount<value.amount) cancellations.push({
  transactionKey:'payapp:full:'+value.transactionId,cancelAmount:value.amount-partialAmount,cancelStatus:'DONE',
  canceledAt:Number.isFinite(value.cancellationObservedAt)?new Date(value.cancellationObservedAt).toISOString():null,
 });
 return {value:{orderId:value.orderId,provider:'payapp',productVersion:productForOrder(value).version,transactionKey:value.transactionId,amount:value.amount,
  balanceAmount:value.status==='canceled'?0:value.amount-partialAmount,approvedAt:value.approvedAt,cancellations,
  status:{approved:'DONE',partial:'PARTIAL_CANCELED',canceled:'CANCELED'}[value.status]}};
}

export function summarize(finance){
 const newest=new Map();
 for(const {value} of finance){
  if(!value?.orderId) continue;
  const old=newest.get(value.orderId);
  if(!old || value.balanceAmount<old.balanceAmount ||
    value.balanceAmount===old.balanceAmount && String(value.observedAt)>String(old.observedAt)) newest.set(value.orderId,value);
 }
 const daily={},monthly={},products={};
 const totals={count:0,gross:0,refund:0,net:0,undatedRefund:0};
 const add=(at,kind,value)=>{
  if(!Number.isFinite(Date.parse(at))||!Number.isSafeInteger(value)) return;
  const kst=new Date(Date.parse(at)+9*3600000).toISOString().slice(0,10);
  for(const [table,key] of [[daily,kst],[monthly,kst.slice(0,7)]]){
   const row=table[key]??={gross:0,refund:0};
   row[kind]+=value;
  }
 };
 for(const item of newest.values()){
  if(!Number.isFinite(Date.parse(item.approvedAt)) || !Number.isSafeInteger(item.amount)) continue;
  const version=productForOrder(item)?.version??'unknown';
  const product=products[version]??={count:0,gross:0,refund:0,net:0};
  product.count++;
  product.gross+=item.amount;
  totals.count++;
  totals.gross+=item.amount;
  add(item.approvedAt,'gross',item.amount);
  const unique=new Map((item.cancellations??[]).filter(cancel=>cancel.cancelStatus==='DONE'&&cancel.transactionKey)
   .map(cancel=>[cancel.transactionKey,cancel]));
  for(const cancel of unique.values()){
   if(!Number.isSafeInteger(cancel.cancelAmount)) continue;
   totals.refund+=cancel.cancelAmount;
   product.refund+=cancel.cancelAmount;
   if(!Number.isFinite(Date.parse(cancel.canceledAt))) totals.undatedRefund+=cancel.cancelAmount;
   add(cancel.canceledAt,'refund',cancel.cancelAmount);
  }
 }
 totals.net=totals.gross-totals.refund;
 for(const product of Object.values(products)) product.net=product.gross-product.refund;
 return {daily,monthly,newest,totals,products};
}

export async function dashboard(config){
 const orderStore=orders(config);
 const raw=await scan(orderStore,'HM-');
 const finance=config.mode==='live'?await scan(financeStore(),'finance/'):{records:[],truncated:false};
 const legacy=config.mode==='live'?await scan(orderStore,'finance/'):{records:[],truncated:false};
 const payapp=config.mode==='live'?await scan(orderStore,'payapp/order/'):{records:[],truncated:false};
 const {newest,daily,monthly,totals,products}=summarize([...legacy.records,...finance.records,...payapp.records.map(payappFinance).filter(Boolean)]);
 const delivery=new Map((await scan(orderStore,'delivery/')).records.map(({key,value})=>[key.split('/').at(-1),value?.state]));
 const mail=new Map((await scan(orderStore,'recovery/delivery/')).records.map(({key,value})=>[key.split('/').at(-1),value?.state]));
 const list=raw.records.filter(({key,value})=>orderPattern.test(key)&&value).map(({value})=>{
  const row=safeOrder(value);
  const record=newest.get(row.orderId);
  return {...row,issuance:delivery.get(row.orderId)??row.issuance,mail:mail.get(row.orderId)??null,financialStatus:record?.status??null,balanceAmount:record?.balanceAmount??null};
 }).sort((a,b)=>b.createdAt-a.createdAt);
 const issues=list.filter(row=>row.issuance==='retry-needed' || row.mail==='retry-needed' ||
  config.mode==='live' && row.approvedAt && !row.financialStatus ||
  ['CANCELED','PARTIAL_CANCELED'].includes(row.financialStatus));
 return {list,daily,monthly,totals,products,salesScope:config.pilot?'pilot':config.mode==='live'?'production':'test',issues,finance:[...newest.values()].map(row=>({
  orderId:row.orderId,status:row.status,amount:row.amount,productVersion:row.productVersion??productForOrder(row)?.version??null,balanceAmount:row.balanceAmount,
  approvedAt:row.approvedAt??null,transactionKey:row.transactionKey??null,
 })),truncated:raw.truncated||finance.truncated||legacy.truncated||payapp.truncated};
}

function approvedDay(row){
 const at=Date.parse(row.approvedAt);
 return Number.isFinite(at)?new Date(at+9*3600000).toISOString().slice(0,10):null;
}

function validScope(scope){
 if(!scope) return true;
 return [scope.from,scope.to].every(date=>{
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date??'')) return false;
  const parsed=new Date(date+'T00:00:00Z');
  return Number.isFinite(parsed.valueOf())&&parsed.toISOString().slice(0,10)===date;
 })&&scope.from<=scope.to;
}

export async function compareFullRange(config,provided,scope){
 if(!validScope(scope)) throw Error('invalid scope');
 const matching=[];
 const orderStore=orders(config);
 for(const [store,prefix] of [[orderStore,'finance/'],[financeStore(),'finance/'],[orderStore,'payapp/order/']]){
  for await(const page of store.list({prefix,paginate:true})){
   for(let i=0;i<page.blobs.length;i+=12){
    const rows=await Promise.all(page.blobs.slice(i,i+12).map(async({key})=>{
     const value=await store.get(key,{type:'json'});
     return prefix==='payapp/order/'?payappFinance({key,value})?.value:value;
    }));
    for(const value of rows){
     if(!value) continue;
     const day=approvedDay(value);
     if(day>=scope.from&&day<=scope.to) matching.push({value});
    }
   }
  }
 }
 return compareSettlements([...summarize(matching).newest.values()],provided,scope);
}

export function compareSettlements(expected,provided,scope){
 const results=[];
 const supplied=new Set();
 if(!validScope(scope)) throw Error('invalid scope');
 const internalById=new Map(expected.filter(row=>!scope||
  approvedDay(row)>=scope.from&&approvedDay(row)<=scope.to).map(row=>[row.orderId,row]));
 for(const row of provided){
  if(!row||!orderPattern.test(row.orderId??'')||!Number.isInteger(row.balanceAmount)||
     typeof row.transactionKey!=='string'||row.transactionKey.length>200) throw Error('invalid settlement');
  if(supplied.has(row.orderId)){
   results.push({orderId:row.orderId,issue:'비교 자료에 중복 주문'});
   continue;
  }
  supplied.add(row.orderId);
  const internal=internalById.get(row.orderId);
  if(!internal || internal.balanceAmount!==row.balanceAmount || internal.transactionKey!==row.transactionKey){
   results.push({orderId:row.orderId,issue:internal?'거래 식별자 또는 잔액 불일치':'내부 거래 없음 또는 대조 범위 밖'});
  }
 }
 if(scope) for(const orderId of internalById.keys()){
  if(!supplied.has(orderId)) results.push({orderId,issue:'정산 자료에 주문 누락'});
 }
 return results;
}
