import {dialogueEncounter,dialogueFarewell,dialogueFree} from './dalmyeong-dialogue.mjs';
import {elementReading} from './dalmyeong-reading.mjs';
import {lunarMonthLength} from './lunar-conversion.mjs';
import {renderLedgerPreview} from './ledger-preview-view.js';
import {renderReadingChart,renderElementSummary} from './reading-chart.js';
import {calculateSaju,pillarElements} from './saju.mjs';
import {fromFreeForm,saveBirthDraft,todayInKorea} from './birth-handoff.js';
import {readPersonalReading} from './free-insights.js';
import {cyclesForSaju} from './fortune-cycles.mjs';
import {readingName} from './reading-name.mjs';
import {analyticsUtm,readingVariant,recordConversion,recordFunnel} from './purchase.js';
recordFunnel('home_view');
const entryUtm=analyticsUtm();
const analyticsSettings=document.querySelector('#analytics-settings');
if(entryUtm && analyticsSettings){
 const tags=new URLSearchParams(Object.entries(entryUtm).map(([key,value])=>['utm_'+key,value]));
 analyticsSettings.hash=tags.toString();
}

const arcIllustrations={
 'story-money':'선 안팎으로 나눈 동전',
 'story-work':'일을 넘기며 건네는 열쇠',
 'story-love':'두 찻잔과 갈라지는 마당길',
};
const episodeIllustrations=[
 '촛불 아래 펼쳐 둔 장부와 붓','기와집 문 너머 등불이 켜진 마당',
 '금빛 자물쇠가 달린 붉은 함','이불 옆에 묶인 붉은 매듭','오행을 상징하는 다섯 그릇',
 '작은 황동 도구를 다루는 손','동전 그릇과 붉은 주머니','붉은 실이 이어 주는 두 꽃가지',
 '찻잔 옆에 봉인된 한지 편지','해가 뜨는 산을 담은 병풍',
];

const byId = id=>document.getElementById(id);
const form = byId('fortune');
const [year,month,day,hour,minute] = ['year','month','day','time','minute'].map(byId);
const result = byId('result');
const calendarType=byId('calendarType');
const isLeapMonth=byId('isLeapMonth');
calendarType.addEventListener('change',()=>{byId('leapField').hidden=calendarType.value!=='lunar';if(calendarType.value!=='lunar')isLeapMonth.value='false';});
const offer = byId('offer');
const checkoutLink = byId('checkoutLink');
result.dataset.variant=readingVariant(result.dataset.variant);
const error = byId('error');
const name = byId('name');
let draft = null;
let readingText = '';
let paymentEnabled = false;

function invalidateReading(){
 if(draft) saveBirthDraft(null);
 draft=null;
 readingText='';
 result.hidden=offer.hidden=true;
 checkoutLink.disabled=true;
}
form.addEventListener('input',invalidateReading);
form.addEventListener('change',invalidateReading);
window.addEventListener('pageshow',event=>{
 if(event.persisted && draft){
  invalidateReading();
  error.textContent='주문하려면 출생 정보를 확인한 뒤 무료 풀이를 다시 봐 주세요.';
 }
});


const fill = (select,values,format)=>{
 for (const value of values) select.add(new Option(format(value),value));
};
const numbers = (start,count)=>Array.from({length:count},(_,index)=>index+start);
const pad = value=>String(value).padStart(2,'0');
const currentYear = Number(todayInKorea().slice(0,4));
fill(year,numbers(1900,currentYear-1899).reverse(),value=>value+'년');
fill(month,numbers(1,12),value=>value+'월');
fill(hour,numbers(0,24),value=>pad(value)+'시');
fill(minute,numbers(1,59),value=>pad(value)+'분');

function updateDays() {
 const previous=day.value;
 day.replaceChildren(new Option('일',''));
 if (!year.value || !month.value) return;
 let limit;
 try{
  limit=calendarType.value==='lunar'?lunarMonthLength(year.value,month.value,isLeapMonth.value==='true'):
   new Date(Date.UTC(Number(year.value),Number(month.value),0)).getUTCDate();
 }catch{
  error.textContent='선택한 음력 월이나 윤달은 달력에 없어요.';
  return;
 }
 error.textContent='';
 fill(day,numbers(1,limit),value=>value+'일');
 if ([...day.options].some(option=>option.value===previous)) day.value=previous;
}
calendarType.addEventListener('change',updateDays);
isLeapMonth.addEventListener('change',updateDays);
year.addEventListener('change',updateDays);
month.addEventListener('change',updateDays);
hour.addEventListener('change',()=>{
 minute.hidden=minute.disabled=hour.value==='';
 if (minute.disabled) minute.value='0';
});

function focusHeading(id) {
 const heading=byId(id);
 heading.focus({preventScroll:true});
 (id==='resultHeading'?result:heading).scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
}

let started=false;
function recordStart(){
 if (started) return;
 started=true;
 recordConversion('free_reading_start');
 recordFunnel('reading_start');
}
const steps=[...form.querySelectorAll('[data-interview-step]')];
let stepIndex=0;
let shareHeading='';
function showInterviewStep(index,focus=false){
 stepIndex=index;
 steps.forEach((step,i)=>{step.hidden=i!==index;});
 byId('interview-back').hidden=index===0;
 byId('interview-next').hidden=index===1;
 byId('interview-submit').hidden=index!==1;
 const call=readingName(name.value.trim()).call;
 byId('interview-line').textContent=[
  '어서 와. 할매가 뭐라고 불러 주면 좋겠니?',
  `${call}, 태어난 날을 알려 다오. 시간은 기억나는 데까지만이면 충분해.`,
 ][index];
 if(focus) steps[index].querySelector('input, select')?.focus({preventScroll:true});
}
function advanceInterview(){
 const fields=[...steps[stepIndex].querySelectorAll('input,select')];
 if(fields.every(field=>field.reportValidity())) showInterviewStep(stepIndex+1,true);
}
byId('interview-next').addEventListener('click',advanceInterview);
byId('interview-back').addEventListener('click',()=>showInterviewStep(stepIndex-1,true));
showInterviewStep(0);
byId('share-fortune').addEventListener('click',async()=>{
 try{
  await navigator.clipboard.writeText(`할매의 운명방 · ${shareHeading}\n나도 내 이야기를 읽어 봤어요.\n${location.origin}/`);
  byId('share-fortune-status').textContent='이름과 생년월일 없이 복사했어요.';
 }catch{byId('share-fortune-status').textContent='이 브라우저에서는 복사를 허용하지 않아요.';}
});
form.addEventListener('input',recordStart);
form.addEventListener('submit',event=>{
 recordStart();
 event.preventDefault();
 if(stepIndex<1){advanceInterview();return;}
 invalidateReading();
 saveBirthDraft(null);
 const input=fromFreeForm({name:name.value,gender:byId('gender').value,calendarType:calendarType.value,isLeapMonth:isLeapMonth.value==='true',year:year.value,month:month.value,day:day.value,hour:hour.value,minute:minute.value});
 error.textContent='';
 if (!input) {
  showInterviewStep(1,true);
  error.textContent='성별과 생년월일을 확인해 주세요. 미래 날짜는 입력할 수 없어요.';
  return;
 }
 let saju;
 try { saju=calculateSaju(input); }
 catch (e) { error.textContent=e.message||'생년월일과 출생 시각을 다시 확인해 주세요.'; return; }

 const chart=saju.dateBoundaryUncertain?{
  ...saju,
  pillars:[null,null,saju.pillars[2],null],
  elements:Object.fromEntries(Object.keys(saju.elements).map(element=>
   [element,pillarElements(saju.pillars[2]).filter(value=>value===element).length])),
 }:saju;
 const cycles=cyclesForSaju(saju);
 const reading=readPersonalReading(cycles,chart);
 const {call}=readingName(input.name);
 const opening=dialogueEncounter(cycles,call);
 byId('greeting').textContent=opening.paragraphs[0];
 const copyParagraph=text=>Object.assign(document.createElement('p'),{textContent:text});
 byId('reading-next-focus').replaceChildren(...opening.paragraphs.slice(1).map(copyParagraph));
 byId('element-meaning').textContent=elementReading(chart.elements);
 if(paymentEnabled) checkoutLink.textContent='나의 운명장부 펼쳐보기';
 byId('resultMeta').textContent=`${input.gender==='male'?'남성':'여성'} · ${input.birthDate} ${input.calendarType==='lunar'?(input.isLeapMonth?'음력 윤달':'음력 평달'):'양력'} · ${input.birthTime||'출생 시각 미상'}`;
 byId('resultHeading').textContent=opening.title;
 const episodes=dialogueFree(cycles,call);
 const scenes=episodes.map(({title,art,paragraphs},index)=>{
  const article=document.createElement('article');
  article.className='episode-card';
  const label=document.createElement('p');
  label.className='episode-label';
  label.textContent=`제${index+1}화 / ${episodes.length}화`;
  const heading=document.createElement('h3');
  heading.textContent=title;
  article.append(label,heading);
  const image=document.createElement('img');
  image.src=`/art/${art}.webp`;
  const sceneArtwork=art==='dalmyeong-2';
  image.width=sceneArtwork?1024:392;
  image.height=sceneArtwork?577:392;
  if(sceneArtwork) image.classList.add('prologue-episode-art');
  image.alt=sceneArtwork?'오래전 저잣거리를 거니는 달명':arcIllustrations[art]??episodeIllustrations[Number(art.slice(8))-1];
  image.loading='lazy';
  image.decoding='async';
  article.append(image);
  for(const text of paragraphs){
   const paragraph=document.createElement('p');
   paragraph.textContent=text;
   article.append(paragraph);
  }
  return article;
 });
 byId('free-episodes').replaceChildren(...scenes);
 scenes[1].after(byId('ledger-interlude').content.cloneNode(true));
 const artwork=byId('day-symbol-art');
 artwork.alt=reading.symbol+'의 상징, '+reading.headline;
 artwork.src='/art/'+reading.imageId+'.webp';
 shareHeading=reading.headline;
 byId('share-fortune-status').textContent='';
 const farewell=dialogueFarewell(cycles);
 byId('ledger-bridge-heading').textContent=farewell.title;
 byId('ledger-bridge-copy').replaceChildren(...farewell.paragraphs.map(copyParagraph));
 renderLedgerPreview(byId('reportSample'),saju);
 const notices = [];
 if (!input.birthTime) notices.push('태어난 시간을 모르니 시주는 비워 두었어요.');
 if (saju.dateBoundaryUncertain) notices.push('태어난 시각을 모르는 날에 절기가 바뀌어, 해와 달의 기둥은 정오 기준 참고값이에요.');
 if (input.birthTime.startsWith('23:')) notices.push('밤 11시대는 하루의 경계를 잡는 방식에 따라 일주와 시주가 달라질 수 있어요.');
 byId('calcNotice').textContent=notices.join(' ');
 byId('calcNotice').hidden=!notices.length;
 renderElementSummary(byId('element-summary-values'),chart.elements);
 renderReadingChart(byId('pillars'),byId('fiveElements'),chart);
 readingText=[opening.title,...opening.paragraphs,byId('resultMeta').textContent,
  reading.headline,...episodes.flatMap(({title,paragraphs})=>[title,...paragraphs]),
  ...notices,'전통 사주 상징을 바탕으로 한 자기 성찰용 풀이입니다.'].join('\n\n');
 result.hidden=false;
 offer.hidden=false;
 draft=input;
 checkoutLink.disabled=!paymentEnabled;
 recordConversion('free_reading_success');
 recordFunnel('reading_complete');
 focusHeading('resultHeading');
});

byId('editBirth').addEventListener('click',()=>{
 invalidateReading();
 showInterviewStep(0,true);
 form.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
});
const retryPaymentStatus=byId('retryPaymentStatus');
async function readPaymentStatus(){
 paymentEnabled=false;
 checkoutLink.disabled=true;
 checkoutLink.textContent='결제 가능 여부 확인 중';
 byId('offerAvailability').textContent='결제 가능 여부를 확인하고 있어요.';
 retryPaymentStatus.hidden=true;
 let status;
 try{
  const response=await fetch('/.netlify/functions/payment',{cache:'no-store'});
  if(!response.ok) throw Error('Payment status unavailable');
  status=await response.json();
  if(typeof status?.enabled!=='boolean') throw Error('Invalid payment status');
 }catch{
  checkoutLink.textContent='현재 주문할 수 없어요';
  byId('offerAvailability').textContent='결제 상태를 확인하지 못했어요. 잠시 후 다시 확인해 주세요.';
  retryPaymentStatus.hidden=false;
  return;
 }
 const {enabled,paymentMode,provider,legal,merchant}=status;
  paymentEnabled=enabled===true;
  checkoutLink.disabled=!paymentEnabled || !draft;
  retryPaymentStatus.hidden=true;
  checkoutLink.textContent=paymentEnabled?'나의 운명장부 펼쳐보기':'현재 주문할 수 없어요';
  if(enabled===true){
   byId('offerAvailability').textContent=paymentMode==='live'?(provider==='payapp'?'페이앱 카드 결제':'토스페이먼츠 카드 결제'):'토스 테스트 결제 · 실제 청구 없음';
   if(paymentMode==='live'){
    for(const notice of document.querySelectorAll('.deploy-preview-ribbon,.preview-footer')) notice.hidden=true;
    for(const link of document.querySelectorAll('[data-policy-link]')){
     const url=legal?.[link.dataset.policyLink];
     if(typeof url==='string') link.href=url;
    }
    if(merchant?.phone && merchant.mailOrderNumber){
     const disclosure=byId('footer-merchant-disclosures');
     disclosure.textContent=[
      merchant.mailOrderNumber&&'통신판매업 신고번호 '+merchant.mailOrderNumber,
      merchant.mailOrderAuthority&&'신고기관 '+merchant.mailOrderAuthority,
      !document.querySelector('.footer a[href^="tel:"]')&&merchant.phone&&'전화 '+merchant.phone,
     ].filter(Boolean).join(' · ');
     disclosure.hidden=false;
    }
   }
  }
  if(!paymentEnabled) byId('offerAvailability').textContent='현재 결제를 받을 수 없어요.';
}
retryPaymentStatus.addEventListener('click',readPaymentStatus);
addEventListener('pageshow',event=>{if(event.persisted) readPaymentStatus();});
readPaymentStatus();
checkoutLink.addEventListener('click',()=>{
 if(!draft || !paymentEnabled) return;
 saveBirthDraft(draft);
 recordConversion('checkout_click');
 recordFunnel('purchase_click');
 location.assign('/checkout.html');
});
if('IntersectionObserver' in window){
 const sampleObserver=new IntersectionObserver(entries=>{
  if(!entries.some(entry=>entry.isIntersecting)) return;
  recordConversion('ledger_preview_end');
  recordConversion('report_sample_view');
  recordFunnel('preview_view');
  sampleObserver.disconnect();
 });
 sampleObserver.observe(byId('reportSample'));
}
byId('saveReading').addEventListener('click',()=>{
 if (!readingText) return;
 const url=URL.createObjectURL(new Blob([readingText],{type:'text/plain;charset=utf-8'}));
 const link=document.createElement('a');
 link.href=url;
 link.download='할매의-운명방-사주이야기.txt';
 link.click();
 setTimeout(()=>URL.revokeObjectURL(url),2000);
});
byId('copyReading').addEventListener('click',async()=>{
 try {
  await navigator.clipboard.writeText(readingText);
  byId('copyStatus').textContent='풀이를 복사했어요.';
 } catch {
  byId('copyStatus').textContent='복사가 어려운 브라우저예요. 글로 저장하기를 이용해 주세요.';
 }
});

if ('IntersectionObserver' in window) {
 const observer=new IntersectionObserver(items=>{
  for (const item of items) if (item.isIntersecting) {
   item.target.classList.add('visible');
   observer.unobserve(item.target);
  }
 },{threshold:.08});
 document.querySelectorAll('.reveal').forEach(item=>observer.observe(item));
}

const prologue=document.querySelector('#dalmyeong-prologue');
prologue?.addEventListener('ended',()=>{document.querySelector('#prologue-end-cta').hidden=false;});
