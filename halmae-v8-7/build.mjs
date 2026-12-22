import {copyFile,mkdir,readFile,rm,writeFile} from 'node:fs/promises';

import {premiumProduct} from './netlify/lib/products.mjs';

const output = new URL('./dist/',import.meta.url);
const publicFiles = [
  'admin.html','admin.js','admin.css','merchant.html','merchant.js','index.html','checkout.html','payment-result.html','report.html',
  'privacy.html','analytics-privacy.html','analytics-preferences.js','refund.html','terms.html','recovery.html',
  'checkout.js','payment-result.js','recovery.js','purchase.js','report-v86.js','birth-handoff.js','free-insights.js','free-reading.js','reading-chart.js','ledger-preview-view.js',
  'v85.css','v86.css','v88.css','v90.css','v91.css','premium-report.css','release.css',
];

await rm(output,{recursive:true,force:true});
await mkdir(output);
await Promise.all(publicFiles.map(file=>copyFile(new URL(file,import.meta.url),new URL(file,output))));

// Serve the same calculation inputs and implementation used at checkout.
await Promise.all(['saju.mjs','calendar-data.mjs','lunar-conversion.mjs','fortune-cycles.mjs','reading-name.mjs','dalmyeong-reading.mjs','dalmyeong-tales.mjs','dalmyeong-dialogue.mjs'].map(file=>
  copyFile(new URL('./netlify/lib/'+file,import.meta.url),new URL(file,output))));

const artNames = ['final-work',...[2,4,5,7,8,9,10,12].map(month=>'ledger-month-'+month),...Array.from({length:6},(_,i)=>'dalmyeong-'+(i+1)),'gap','eul','byeong','jeong','mu','gi','gyeong','sin','im','gye','story-money','story-work','story-love',...Array.from({length:10},(_,index)=>'episode-'+(index+1))];
await mkdir(new URL('art/',output));
await Promise.all(artNames.map(name=>{
  const path='art/'+name+'.webp';
  return copyFile(new URL(path,import.meta.url),new URL(path,output));
}));

await Promise.all(['share.jpg','favicon.png','host.webp','hanok.webp',...['autumn','byeong','eul','gap','gi','gye','gyeong','im','jeong','love','money','mu','person','sin','spring','summer','winter','work','year'].map(name=>'master-'+name+'.webp')].map(file=>
  copyFile(new URL('./art/'+file,import.meta.url),new URL('art/'+file,output))));
if(process.env.PAYMENT_RUNTIME_TIER==='production'){
 if(process.env.CAMPAIGN_MEASUREMENT_ENABLED==='true'){
  const purchase=new URL('purchase.js',output);
  await writeFile(purchase,(await readFile(purchase,'utf8')).replace('const campaignBuildEnabled=false;','const campaignBuildEnabled=true;'));
 }
 const index=new URL('index.html',output);
 const html=await readFile(index,'utf8');
 await writeFile(index,html
  .replace(/<div class="deploy-preview-ribbon"[^>]*>.*?<\/div>/,'')
  .replace(/<div class="preview-footer"[^>]*>.*?<\/div>/,''));
}

const configuredOrigin=process.env.SITE_PUBLIC_ORIGIN;
if(configuredOrigin){
  const site=new URL(configuredOrigin);
  if(site.protocol!=='https:' || site.href!==site.origin+'/'){
    throw new Error('SITE_PUBLIC_ORIGIN must be an HTTPS origin without a path.');
  }
  const index=new URL('index.html',output);
  const html=await readFile(index,'utf8');
  await writeFile(index,html.replace('content="/art/share.jpg"',`content="${site.origin}/art/share.jpg"`)
    .replace('</head>',`<link rel="canonical" href="${site.origin}/"><meta property="og:url" content="${site.origin}/"></head>`));
}

const supportPhone=process.env.LIVE_SUPPORT_PHONE;
if(supportPhone){
 if(!/^0\d{1,2}-\d{3,4}-\d{4}$/.test(supportPhone)) throw Error('Invalid LIVE_SUPPORT_PHONE');
 const phoneLink=` · 전화 <a href="tel:${supportPhone}">${supportPhone}</a>`;
 await Promise.all(['index.html','merchant.html','terms.html','privacy.html','refund.html'].map(async file=>{
  const path=new URL(file,output);
  const html=await readFile(path,'utf8');
  await writeFile(path,html.replace('<!-- support-phone -->',phoneLink));
 }));
}

// Publish the archived notice verbatim, and only on the bound pilot build.
if(process.env.PAYMENT_RUNTIME_TIER==='payapp-pilot' && process.env.SITE_ID &&
   process.env.SITE_ID===process.env.PAYAPP_PILOT_SITE_ID && process.env.SITE_ID!==process.env.PAYMENT_LIVE_SITE_ID){
  const {text}=JSON.parse(await readFile(new URL('./netlify/lib/policies/pilot-privacy.json',import.meta.url),'utf8'));
  const escape=value=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  await writeFile(new URL('pilot-privacy.html',output),
    '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>운영자 결제 검수 개인정보 안내</title><main>'+
    text.split('\n\n').map((paragraph,index)=>index===0?'<h1>'+escape(paragraph)+'</h1>':'<p>'+escape(paragraph)+'</p>').join('')+
    '</main></html>');
}


// The private review is never copied to dist. Build the production entry only
// from the customer views, and keep the paid manuscript on the server.
if(process.env.PAYMENT_RUNTIME_TIER==='production' &&
 process.env.DALMYEONG_PRODUCT_VERSION==='dalmyeong-2-2027' &&
 process.env.DALMYEONG_V2_RELEASE_APPROVED==='true' &&
 process.env.LIVE_POLICY_VERSION==='dalmyeong-2-2027-v1'){
 const review=new URL('review-v2/',output);
 await mkdir(review);
 const purchaseFile=new URL('purchase.js',output);
 const purchase=await readFile(purchaseFile,'utf8');
 await writeFile(purchaseFile,purchase.replace('halmae-analytics-consent-v1','halmae-analytics-consent-v2'));
 let html=await readFile(new URL('review-v2/index.html',import.meta.url),'utf8');
 html=html.replace(/<section id="checkout"[\s\S]*?(?=<\/main>)/,'')
  .replace(/<details class="samples">[\s\S]*?<\/details>/,'')
  .replace(/<span class="test-label">.*?<\/span>/,'')
  .replace(/<div id="review-consent-actions"[^>]*>.*?<\/div>/,'')
  .replace(' | 2.0 검수','')
  .replace('<meta name="robots" content="noindex,nofollow">','').replace("connect-src 'none'","connect-src 'self'")
  .replace(' 검수본에서는 이 탭에서만 확인합니다.','')
  .replace(' 검수본은 모의 결제로 열립니다.','')
  .replace(' 검수본에서는 브라우저 안에서만 처리해요.','')
  .replace('<footer>','<footer><nav aria-label="구매 및 사업자 안내"><a href="/merchant.html">사업자 정보</a><a href="mailto:valueseeker123@naver.com">고객 문의</a><a href="https://www.ftc.go.kr/www/biz/bizCommList.do?key=5375">사업자 확인</a><a href="/payment-result.html">구매한 장부 다시 보기</a><a href="/premium-terms.html">이용약관</a><a href="/premium-privacy.html">개인정보처리방침</a><a href="/premium-refund.html">취소·환불 안내</a></nav>')
  .replaceAll('../art/','/art/').replace('./review.css','/review-v2/review.css').replace('./review.mjs','/review-v2/review.mjs');
 await writeFile(new URL('index.html',output),html);
 const checkoutFile=new URL('checkout.html',output);
 const {amount,chapters,days,name}=premiumProduct;
 const price=new Intl.NumberFormat('ko-KR').format(amount)+'원';
 const checkout=await readFile(checkoutFile,'utf8');
 await writeFile(checkoutFile,checkout
  .replace('<h1>달명의 운명장부</h1>',`<h1>${name}</h1>`)
  .replaceAll('24,900원',price)
  .replace('26편 · 365일 열람',`${chapters}장 · ${days}일 열람`)
  .replace('장부 26편 제공',`장부 ${chapters}장 제공`)
  .replace('<details id="checkout-sample"','<details hidden id="checkout-sample"'));
 const ui=await readFile(new URL('review-v2/review.mjs',import.meta.url),'utf8');
 await writeFile(new URL('review.mjs',review),ui.replace('createConversionReading as createReading','createReading').replace('./conversion-reading.mjs','./public-reading.mjs').replace('const liveExperience=false;','const liveExperience=true;'));
 for(const file of ['review.css','public-reading.mjs','conversion-topics.mjs']) await copyFile(new URL('review-v2/'+file,import.meta.url),new URL(file,review));
 for(const tone of ['welcome','amused','smile','thoughtful']) await copyFile(new URL('art/master-host-'+tone+'.webp',import.meta.url),new URL('art/master-host-'+tone+'.webp',output));
 await copyFile(new URL('art/final-ledger.webp',import.meta.url),new URL('art/final-ledger.webp',output));
 for(const file of ['dalmyeong-story-serif.woff','dalmyeong-story-font-license.txt']) await copyFile(new URL('art/'+file,import.meta.url),new URL('art/'+file,output));
 const policy=JSON.parse(await readFile(new URL('netlify/lib/policies/dalmyeong-2-2027-v1.json',import.meta.url),'utf8'));
 const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 for(const kind of ['terms','privacy','refund']){
  const [title,...paragraphs]=policy[kind].text.split('\n');
  await writeFile(new URL('premium-'+kind+'.html',output),'<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/v85.css"><title>'+escape(title)+'</title><main class="paper"><h1>'+escape(title)+'</h1>'+paragraphs.map(p=>'<p>'+escape(p)+'</p>').join('')+'</main></html>');
 }
}
