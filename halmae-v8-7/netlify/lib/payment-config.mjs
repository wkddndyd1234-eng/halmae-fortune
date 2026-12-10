import premiumPolicy from './policies/dalmyeong-2-2027-v1.json' with {type:'json'};
import {PREMIUM_POLICY,PREMIUM_VERSION} from './products.mjs';
import {isIP} from 'node:net';
import {policyArchive} from './contract-archive.mjs';
import policyDocument from './policies/2026-12-04-v1.json' with {type:'json'};

import pilotPrivacy from './policies/pilot-privacy.json' with {type:'json'};

const policySource=JSON.stringify(policyDocument);
export const PRICE = 24900;
export const validOrderAmount=amount=>amount===PRICE||amount===29900||amount===39900;
export const ORDER_NAME = '달명의 운명장부';
export const DAY = 24 * 60 * 60 * 1000;

const previewOrigins = new Set([
  'https://halmae-fortune-v87-preview.netlify.app',
  'https://test-v87--halmae-fortune-v87-preview.netlify.app',
]);

export function isPreview(req) {
  return previewOrigins.has(new URL(req.url).origin);
}

function legalUrl(value){
  try {
    const url=new URL(value);
    return url.protocol==='https:'&&!url.username&&!url.password?url.href:null;
  } catch { return null; }
}

export function merchantReady(env=process.env){
  const phone=env.LIVE_SUPPORT_PHONE??'';
  const mailOrder=env.LIVE_MAIL_ORDER_NUMBER??'';
  const officer=env.LIVE_PRIVACY_OFFICER??'';
  return env.LIVE_MERCHANT_DISCLOSURES_APPROVED==='true' &&
    /^0\d{1,2}-\d{3,4}-\d{4}$/.test(phone) &&
    /^\d{4}-[가-힣]{2,20}-\d{4,8}$/.test(mailOrder) &&
    /^[가-힣A-Za-z][가-힣A-Za-z .'-]{1,59}$/.test(officer) &&
    !/미정|대기|미확정|담당자|추후|TBD|placeholder/i.test(officer);
}

export function paymentConfig(req, selection=process.env.PAYMENT_PROVIDER) {
  const {PAYMENT_MODE, TOSS_TEST_CLIENT_KEY, TOSS_TEST_SECRET_KEY, REPORT_TOKEN_SECRET} = process.env;
  const origin = new URL(req.url).origin;
  if (PAYMENT_MODE === 'live') {
    const {PAYMENT_LIVE_ORIGIN,TOSS_LIVE_CLIENT_KEY,TOSS_LIVE_SECRET_KEY,LIVE_REPORT_TOKEN_SECRET,
      PAYMENT_LIVE_APPROVED,PAYMENT_LIVE_SALES_ENABLED,PAYMENT_RUNTIME_TIER,URL,SITE_ID,PAYMENT_LIVE_SITE_ID,TOSS_LIVE_MERCHANT_ID,
      PAYMENT_LIVE_WEBHOOK_KEY,PAYMENT_LIVE_OPERATOR_TOKEN,LIVE_TERMS_URL,LIVE_PRIVACY_URL,LIVE_REFUND_URL}=process.env;
    const payapp=selection==='payapp';
    const pilot=PAYMENT_RUNTIME_TIER==='payapp-pilot';
    const pilotSite=process.env.PAYAPP_PILOT_SITE_ID;
    const pilotOrigin=process.env.PAYAPP_PILOT_ORIGIN;
    const validBinding=pilot
      ? payapp && Boolean(PAYMENT_LIVE_SITE_ID && PAYMENT_LIVE_ORIGIN && pilotSite && pilotOrigin) &&
        SITE_ID===pilotSite && origin===pilotOrigin && pilotSite!==PAYMENT_LIVE_SITE_ID && pilotOrigin!==PAYMENT_LIVE_ORIGIN
      : PAYMENT_RUNTIME_TIER==='production' && SITE_ID===PAYMENT_LIVE_SITE_ID && origin===PAYMENT_LIVE_ORIGIN;
    const salesRequested=pilot
      ? PAYMENT_LIVE_SALES_ENABLED==='false' && process.env.PAYAPP_PILOT_SALES_ENABLED==='true'
      : PAYMENT_LIVE_SALES_ENABLED==='true';
    const credentials=payapp?{userid:process.env.PAYAPP_USER_ID,linkkey:process.env.PAYAPP_LINK_KEY,
      linkval:process.env.PAYAPP_LINK_VALUE,requestkey:process.env.PAYAPP_REQUEST_KEY}:null;
    const providerReady=payapp?Object.values(credentials).every(Boolean):
      Boolean(TOSS_LIVE_MERCHANT_ID && /^live_(?:gck|ck)_[A-Za-z0-9_]+$/.test(TOSS_LIVE_CLIENT_KEY??'') &&
        /^live_(?:gsk|sk)_[A-Za-z0-9_]+$/.test(TOSS_LIVE_SECRET_KEY??''));
    if (isPreview(req) || !validBinding || !SITE_ID || URL?.replace(/\/$/,'')!==origin || !origin.startsWith('https://') ||
        PAYMENT_LIVE_APPROVED!=='true' || !providerReady ||
        (LIVE_REPORT_TOKEN_SECRET?.length??0)<32 || LIVE_REPORT_TOKEN_SECRET===REPORT_TOKEN_SECRET) return null;
    const legal={terms:legalUrl(LIVE_TERMS_URL),privacy:legalUrl(LIVE_PRIVACY_URL),refund:legalUrl(LIVE_REFUND_URL)};
    const configuredVersion=process.env.LIVE_POLICY_VERSION;
    const salesPolicyApproved=pilot
      ? pilotPrivacy.status==='approved' && process.env.PAYAPP_PILOT_POLICY_APPROVED==='true'
      : process.env.LIVE_POLICY_APPROVED==='true';
    const policyVersion=pilot ? pilotPrivacy.version : configuredVersion;
    const pilotDocument=pilot && configuredVersion===policyDocument.version
      ? {version:policyVersion,
          terms:{...policyDocument.terms,url:origin+'/terms.html'},
          privacy:{url:origin+'/pilot-privacy.html',text:pilotPrivacy.text},
          refund:{...policyDocument.refund,url:origin+'/refund.html'}}
      : null;
    if(pilotDocument) Object.assign(legal,{
      terms:pilotDocument.terms.url,privacy:pilotDocument.privacy.url,refund:pilotDocument.refund.url,
    });
    const premiumRequested=!pilot && process.env.DALMYEONG_PRODUCT_VERSION===PREMIUM_VERSION;
    const premiumReady=payapp && process.env.DALMYEONG_V2_RELEASE_APPROVED==='true' && configuredVersion===PREMIUM_POLICY;
    const policy=policyArchive(pilot ? JSON.stringify(pilotDocument ?? {}) : premiumRequested && premiumReady ? JSON.stringify(premiumPolicy) : policySource,policyVersion,legal);
    const merchant=merchantReady()?{phone:process.env.LIVE_SUPPORT_PHONE,
      mailOrderNumber:process.env.LIVE_MAIL_ORDER_NUMBER,privacyOfficer:process.env.LIVE_PRIVACY_OFFICER,...(payapp?{mailOrderAuthority:process.env.LIVE_MAIL_ORDER_AUTHORITY}:{})}:null;
    const salesEnabled=Boolean(merchant && policy) && salesPolicyApproved && salesRequested && (!premiumRequested || premiumReady) &&
      (payapp
        ? process.env.PAYAPP_OPERATION_APPROVED==='true' && Boolean(process.env.LIVE_RECOVERY_RESEND_API_KEY) &&
          /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(process.env.LIVE_RECOVERY_FROM_EMAIL??'') &&
          /^[a-f0-9]{64}$/i.test(process.env.PAYAPP_CONTRACT_EMAIL_KEY??'') &&
          Boolean(process.env.LIVE_MAIL_ORDER_AUTHORITY?.trim())
        : process.env.PAYMENT_WEBHOOK_PUBLIC==='true'
          ? (process.env.PAYMENT_WEBHOOK_ALLOWED_IPS??'').split(',').every(ip=>Boolean(isIP(ip.trim())))
          : (PAYMENT_LIVE_WEBHOOK_KEY?.length??0)>=32) && (PAYMENT_LIVE_OPERATOR_TOKEN?.length??0)>=32 &&
      PAYMENT_LIVE_WEBHOOK_KEY!==PAYMENT_LIVE_OPERATOR_TOKEN;
    return {origin,mode:'live',salesEnabled,...(pilot?{pilot:true}:{}),legal,policyVersion,policy,merchant,
      ...(payapp?{provider:'payapp',payapp:{origin,...credentials}}:{}),
      clientKey:TOSS_LIVE_CLIENT_KEY,secretKey:TOSS_LIVE_SECRET_KEY,tokenSecret:LIVE_REPORT_TOKEN_SECRET,identitySecret:process.env.LIVE_IDENTITY_SECRET||LIVE_REPORT_TOKEN_SECRET,merchantId:TOSS_LIVE_MERCHANT_ID};
  }
  if (PAYMENT_MODE !== 'test' || !isPreview(req) ||
      !/^test_(?:gck|ck)_[A-Za-z0-9_]+$/.test(TOSS_TEST_CLIENT_KEY ?? '') ||
      !/^test_(?:gsk|sk)_[A-Za-z0-9_]+$/.test(TOSS_TEST_SECRET_KEY ?? '') ||
      (REPORT_TOKEN_SECRET?.length ?? 0) < 32) return null;
  return {origin, mode:'test', salesEnabled:true, clientKey: TOSS_TEST_CLIENT_KEY, secretKey: TOSS_TEST_SECRET_KEY};
}

export const checkoutScope=config=>config.mode==='live'?'toss-live-checkout':'toss-test-checkout';
export const recoveryScope=config=>config.mode==='live'?'toss-live-recovery-v1':'toss-test-recovery-v2';
