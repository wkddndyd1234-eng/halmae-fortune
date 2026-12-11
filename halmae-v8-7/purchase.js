import {saveBirthDraft} from './birth-handoff.js';

export const checkoutKey = 'halmae-test-checkout';
export const reportKey = 'halmae-last-test-report';
const orderKey = 'halmae-preview-order';
const paidOrderKey = 'halmae-last-paid-order';

export function recentPaidOrder() {
  try { return localStorage.getItem(paidOrderKey) || recentOrder(); }
  catch { return recentOrder(); }
}

export function recentOrder() {
  try { return localStorage.getItem(orderKey); }
  catch { return null; }
}

export function rememberOrder(orderId) {
  if (!orderId) return;
  try { localStorage.setItem(orderKey,orderId); }
  catch { /* A buyer can enter their order number manually. */ }
}

const conversionKey = 'halmae-conversion-counts';
const variantKey = 'halmae-reading-variant';
const variants = new Set(['ledger','story']);
const funnelKey='halmae-funnel-v1';
const funnelStages=new Set(['home_view','reading_start','reading_complete','reading_view','preview_view','purchase_click','checkout_view','payment_request_error','payment_approved','test_payment_approved']);
const campaignKey='halmae-campaign-v1';
const campaignBuildEnabled=false;
let campaignPaused=false;

export const analyticsConsentKey='halmae-analytics-consent-v1';
export const analyticsOptOutKey='halmae-analytics-opt-out';

export function analyticsUtm(search=location.search){
  const params=new URLSearchParams(search);
  const entries=['source','medium','campaign'].map(key=>[key,params.get('utm_'+key)?.toLowerCase()]);
  return entries.every(([,value])=>value&&/^[a-z][a-z0-9_-]{0,47}$/.test(value))
    ? Object.fromEntries(entries) : null;
}


export function visitCampaign() {
  try {
    if(!campaignBuildEnabled || campaignPaused || localStorage.getItem(analyticsConsentKey)!=='yes' ||
       localStorage.getItem(analyticsOptOutKey)==='1' || navigator.webdriver) return null;
    const persisted=sessionStorage.getItem(campaignKey);
    if(persisted) return JSON.parse(persisted);
    const params=new URLSearchParams(location.search);
    let attribution=analyticsUtm();
    if(!attribution){
      let host='';
      try { host=new URL(document.referrer).hostname; } catch { /* No referrer. */ }
      const domain=name=>host===name||host.endsWith('.'+name);
      const source=domain('instagram.com')?'instagram':domain('facebook.com')||domain('fb.com')?'facebook':
        domain('youtube.com')||domain('youtu.be')?'youtube':domain('clip.naver.com')?'naver_clip':
        host===location.hostname?'unknown':host?'other':params.has('utm_source')?'unknown':'direct';
      attribution={source,medium:host?'referral':'none',campaign:'unassigned'};
    }
    const context={attribution,visit:crypto.randomUUID()};
    sessionStorage.setItem(campaignKey,JSON.stringify(context));
    return context;
  } catch { return null; }
}

export function readFunnel() {
  try {
    const stored=JSON.parse(sessionStorage.getItem(funnelKey)??'{}');
    return Object.fromEntries([...funnelStages].filter(stage=>stored?.[stage]===true).map(stage=>[stage,true]));
  } catch { return {}; }
}

export function recordFunnel(stage) {
  if(!funnelStages.has(stage)) return;
  try {
    const progress=readFunnel();
    if(!progress[stage]) sessionStorage.setItem(funnelKey,JSON.stringify({...progress,[stage]:true}));
  } catch { /* Purchase works even when browser storage is unavailable. */ }
  if(stage==='payment_approved'||stage==='test_payment_approved') return;
  if(!campaignBuildEnabled) return;
  const context=visitCampaign();
  if(context && allowStageEvent(stage)) void fetch('/.netlify/functions/campaign-event',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({context,stage,event:crypto.randomUUID()}),
    credentials:'omit',referrerPolicy:'no-referrer',keepalive:true,
  }).then(response=>{if(response.status===204) campaignPaused=true;}).catch(()=>{});
}
function allowStageEvent(stage){
  try{
    const key='halmae-analytics-limit:'+stage;
    const count=Number(sessionStorage.getItem(key)??0);
    if(count>=5) return false;
    sessionStorage.setItem(key,String(count+1));
    return true;
  }catch{return false;}
}

const events = new Set([
  'free_reading_start','free_reading_success','ledger_preview_mid','ledger_preview_end',
  'checkout_click','checkout_view','report_sample_view','test_order_created',
  'test_payment_open','test_payment_cancel','test_payment_failure','test_payment_success',
  'test_report_view',
]);

export function readingVariant(preferred='ledger') {
  const variant = variants.has(preferred) ? preferred : 'ledger';
  try {
    const saved = sessionStorage.getItem(variantKey);
    if (variants.has(saved)) return saved;
    sessionStorage.setItem(variantKey,variant);
  } catch { /* The page keeps its configured variant if storage is unavailable. */ }
  return variant;
}

export function recordConversion(event) {
  if (!events.has(event)) return;
  try {
    const key = conversionKey+':'+readingVariant();
    const stored = JSON.parse(sessionStorage.getItem(key) || '{}');
    const counts = Object.fromEntries([...events].filter(name=>Number.isSafeInteger(stored?.[name])&&stored[name]>=0)
      .map(name=>[name,stored[name]]));
    counts[event] = (counts[event] || 0) + 1;
    sessionStorage.setItem(key,JSON.stringify(counts));
  } catch { /* Counters are optional and stay in this tab. */ }
}

export async function post(name, body, token) {
  const headers = {'Content-Type':'application/json'};
  if (token) headers.Authorization = 'Bearer '+token;
  const response = await fetch('/.netlify/functions/'+name,{
    method:'POST',headers,body:JSON.stringify(body),
  });
  let result;
  try { result = await response.json(); }
  catch { throw Error('연결이 잠시 끊겼어요. 잠시 후 다시 시도해 주세요.'); }
  if (!response.ok) {
    const error=Error(result.error || '요청을 처리하지 못했습니다.');
    error.status=response.status;
    error.restartCheckout=result.restartCheckout===true;
    error.paymentRequestUnconfirmed=result.paymentRequestUnconfirmed===true;
    throw error;
  }
  return result;
}

export const callbackKey = 'halmae-test-payment-callback';

export function rememberReport(result) {
  rememberOrder(result.orderId);
  if(result.orderId){
    try { localStorage.setItem(paidOrderKey,result.orderId); }
    catch { /* Reopening is available through the order number or recovery email. */ }
  }
  try { sessionStorage.setItem(reportKey,JSON.stringify(result)); }
  catch { /* A report link still works without browser storage. */ }
}

export function forgetCheckout() {
  removeSessionKeys([checkoutKey,callbackKey]);
}


function removeSessionKeys(keys) {
  try { for (const key of keys) sessionStorage.removeItem(key); }
  catch { /* Storage is already inaccessible. */ }
}

export function forgetReport() {
  removeSessionKeys([reportKey]);
}

export function clearPurchaseStorage() {
  saveBirthDraft(null);
  forgetCheckout();
  forgetCheckoutAttempt();
  forgetPayappAttempt();
  forgetReport();
  removeSessionKeys([funnelKey,conversionKey,variantKey,...[...variants].map(variant=>conversionKey+':'+variant)]);
  try {
    localStorage.removeItem(orderKey);
    localStorage.removeItem(paidOrderKey);
  } catch { /* Storage is inaccessible. */ }
}

// One attempt per tab survives payment return and retry without retaining form values.
const attemptStorageKey='halmae-live-checkout-attempt';
let memoryAttempt;
export function checkoutAttempt(){
  if(memoryAttempt) return memoryAttempt;
  try { memoryAttempt=sessionStorage.getItem(attemptStorageKey); } catch { /* Use memory. */ }
  if(!memoryAttempt){
    memoryAttempt=crypto.randomUUID();
    try { sessionStorage.setItem(attemptStorageKey,memoryAttempt); } catch { /* Use memory. */ }
  }
  return memoryAttempt;
}
export function forgetCheckoutAttempt(){
  memoryAttempt=undefined;
  removeSessionKeys([attemptStorageKey]);
}

// Persist only the random attempt identifier, never the checkout form or link.
const payappAttemptKey='halmae-payapp-checkout-attempt';
export function payappAttempt(){
  try {
    const existing=localStorage.getItem(payappAttemptKey);
    if(existing) return existing;
    const attempt=checkoutAttempt();
    localStorage.setItem(payappAttemptKey,attempt);
    return attempt;
  } catch { return checkoutAttempt(); }
}

export function forgetPayappAttempt(){
  forgetCheckoutAttempt();
  try { localStorage.removeItem(payappAttemptKey); }
  catch { /* Storage is inaccessible. */ }
}
