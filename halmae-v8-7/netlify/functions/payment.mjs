import {checkoutProduct,PREMIUM_VERSION} from '../lib/products.mjs';
import {pilotOperator} from '../lib/admin-auth.mjs';
import {financeStore,orders,json,parse,verifyProvider,error} from '../lib/shared.mjs';
import {DAY,checkoutScope,isPreview,paymentConfig} from '../lib/payment-config.mjs';
import {mailConfig} from '../lib/recovery-mail.mjs';
import {browserKey,eligibleOrder,fingerprint,orderPattern,recordApproval,reportLink,verifiedPurchase} from '../lib/entitlement.mjs';
import {liveRevoked,saveLiveSnapshot} from '../lib/live-ledger.mjs';
import {approvedPayment,confirmPayment} from '../lib/toss.mjs';

export default async (req,context) => {
  const config = req.method==='POST'?paymentConfig(req,'toss'):paymentConfig(req);
  if (req.method === 'GET') {
    const adminPreview = isPreview(req) && (process.env.DEMO_ACCESS_CODE?.length ?? 0)>=12;
    const enabled=Boolean(config?.salesEnabled && (!config.pilot || await pilotOperator(req,context).catch(()=>false)));
    const product=checkoutProduct(config);
    return json({enabled,...(enabled&&product.version===PREMIUM_VERSION?{product}:{}),...(config?.mode==='live'?{paymentMode:'live',...(config.provider?{provider:config.provider}:{}),...(config.merchant?{merchant:config.merchant}:{}),...(enabled?{legal:config.legal,policyVersion:config.policyVersion,policyDigest:config.policy.digest}:{})}:{}),...(mailConfig(config)?{recoveryEnabled:true}:{}),
      ...(adminPreview?{adminPreview:true}:{})});
  }
  if (req.method !== 'POST') return json({error:'Method not allowed'},405);
  if (!config) return json({error:'현재 결제를 확인할 수 없어요.'},503);
  try {
    const {orderId,paymentKey,amount} = await parse(req);
    const claim = verifyProvider((req.headers.get('authorization') ?? '').replace(/^Bearer /,''),config);
    const denied = () => json({error:'이 브라우저에서 시작한 유효한 주문이 필요합니다.'},403);
    const signedCheckout = claim?.scope === checkoutScope(config) && claim.orderId === orderId;
    const key = browserKey(req);
    const origin = req.headers.get('origin');
    if (typeof orderId !== 'string' || !orderPattern.test(orderId) ||
        (!signedCheckout && (!key || (origin && origin !== config.origin)))) return denied();
    const store = orders(config);
    const order = await store.get(orderId,{type:'json'});
    if (!signedCheckout && (order?.browserHash !== fingerprint('browser',key,config) ||
        !Number.isFinite(order.createdAt) || order.createdAt+DAY<=Date.now())) return denied();
    if (amount !== order?.amount) return json({error:'주문 금액을 확인해 주세요.'},400);
    if (!eligibleOrder(order,orderId,config) || order.channel==='payapp-live') {
      return json({error:'테스트 주문 상태를 확인해 주세요.'},409);
    }
    if (order.paymentKey && order.paymentKey !== paymentKey) {
      return json({error:'이미 다른 결제 정보가 기록된 주문입니다.'},409);
    }
    if(config.mode==='live' && !config.salesEnabled){
      const existing=await verifiedPurchase(config,store,order);
      const link=existing && reportLink(existing,Date.now(),config);
      return link?json(link):json({error:'새 결제 승인이 일시 중지되었습니다.'},503);
    }
    if(config.mode==='live' && (await liveRevoked(store,order)||await financeStore().get('erased/'+orderId,{type:'json'}))) return json({error:'취소된 주문입니다.'},409);
    if(config.mode==='live'){
      if(typeof paymentKey!=='string' || !/^[!-~]{1,200}$/.test(paymentKey)) return json({error:'결제 정보를 확인해 주세요.'},400);
      const binding='approval/'+orderId;
      const digest=fingerprint('approval-key',paymentKey,config);
      const first=await store.setJSON(binding,{digest},{onlyIfNew:true});
      if(!first.modified && (await store.get(binding,{type:'json'}))?.digest!==digest){
        return json({error:'이 주문은 이미 다른 결제 승인 요청에 연결됐어요.'},409);
      }
    }
    const payment = await confirmPayment(config, orderId, paymentKey,order.amount);
    if (!approvedPayment(payment, orderId, paymentKey,config,order.amount)) {
      return json({error:'완료된 테스트 카드 결제를 확인하지 못했습니다.'},409);
    }
    // Concurrent approvals of this order record the same provider timestamp and expiry.
    if(config.mode==='live' && (!await saveLiveSnapshot(config,store,order,payment) || await liveRevoked(store,order))){
      return json({error:'결제 상태를 확인해 주세요.'},409);
    }
    const purchase=await recordApproval(store,order,payment,Date.now(),config);
    const link = purchase && reportLink(purchase,Date.now(),config);
    return link ? json(link) : json({error:'장부 열람 기간이 끝났어요.'},410);
  } catch (e) {
    return error(e);
  }
};
