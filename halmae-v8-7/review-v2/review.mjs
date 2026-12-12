import {createReading, examples} from './manuscript.mjs';
import {analyticsConsentKey, analyticsUtm, recordFunnel} from '../purchase.js';

import {renderReadingChart,renderElementSummary} from '../reading-chart.js';

const liveExperience=false;
const byId = id => document.getElementById(id);
const views = document.querySelectorAll('.view');
const form = byId('birth');
const birthStatus=byId('birth-status');
birthStatus.addEventListener('cancel',event=>event.preventDefault());
const order = byId('order');
const price = new Intl.NumberFormat('ko-KR').format(18900)+'원';
const format = value => String(value).padStart(2,'0');
const stage = {hero:'home_view',checkout:'checkout_view'};
const topicArt=['person','work','money','love','year'];
const topicIcons=['☾','✦','◈','♡','◷'];
const sectionIcons=['◈','✦','◇','♡','◷'];
const artUrl=key=>new URL('../art/'+(key.startsWith('classic-')?key.slice(8):'master-'+key)+'.webp',import.meta.url).href;
const requiredLabels = ['출생정보 확인','개인정보 수집·이용 동의','이용약관 확인','청약철회 제한 확인','결제 후 즉시 제공 요청'];
let current = 'hero';
let reading;
let birth;
let chapterIndex = 0;
let consent = readConsent();
let observer;

function readConsent() {
 try {return localStorage.getItem(analyticsConsentKey);}
 catch {return null;}
}
function track(event) {
 if(consent==='yes') recordFunnel(event); // Review source leaves third-party/production delivery disabled.
}
function show(view, focusHeading=true) {
 current=view;
 for(const section of views) section.hidden=section.id!==view;
 observer?.disconnect();
 updateSticky();
 window.scrollTo(0,0);
 if(focusHeading)byId(view).querySelector('h1')?.focus({preventScroll:true});
 if(stage[view])track(stage[view]);
 if(view==='result')observeReading();
}
function showOffer() {
 byId('offer').scrollIntoView();
 byId('offer-title').setAttribute('tabindex','-1');
 byId('offer-title').focus({preventScroll:true});
}
function updateSticky() {
 const secondCard=byId('cards').children[1];
 const visible=current==='result'&&secondCard?.getBoundingClientRect().top<innerHeight*.45&&
  scrollY>100&&byId('buy').getBoundingClientRect().bottom>innerHeight-64;
 byId('sticky').hidden=!visible;
 document.body.classList.toggle('has-sticky',visible);
}
function observeReading() {
 observer=new IntersectionObserver(entries=>{
  for(const entry of entries){
   if(!entry.isIntersecting) continue;
   track(entry.target.id==='preview-content'?'preview_view':'reading_view');
   observer.unobserve(entry.target);
  }
 },{threshold:.15});
 observer.observe(byId('preview-content'));
 const firstCard=byId('cards').firstElementChild;
 if(firstCard)observer.observe(firstCard);
}
addEventListener('scroll',updateSticky,{passive:true});
addEventListener('resize',updateSticky);

function element(tag,text,className) {
 const node=document.createElement(tag);
 node.textContent=text;
 if(className)node.className=className;
 return node;
}
function fillOptions(id,first,start,end,suffix,toValue=String) {
 const select=byId(id);
 select.add(new Option(first,''));
 const step=Math.sign(end-start)||1;
 for(let n=start;step*(end-n)>=0;n+=step)select.add(new Option(n+suffix,toValue(n)));
}
fillOptions('year','연도',new Date().getFullYear(),1900,'년');
fillOptions('month','월',1,12,'월',format);
fillOptions('day','일',1,31,'일',format);
fillOptions('hour','시간 모름',0,23,'시',format);
fillOptions('minute','분',0,59,'분',format);
byId('minute').options[1].selected=true;
document.querySelectorAll('[data-price]').forEach(node=>node.textContent=price);
function syncBirth() {
 byId('leap-row').hidden=form.elements.calendarType.value!=='lunar';
 byId('minute').disabled=!form.elements.hour.value;
 byId('minute').required=!byId('minute').disabled;
}
form.addEventListener('change',syncBirth);

function inlineSpeech(message,expression='welcome'){
 const box=element('div','','host-line');
 const avatar=element('img','');
 avatar.src=artUrl('host-'+expression);
 avatar.alt='';
 avatar.width=54;
 avatar.height=54;
 box.append(avatar,element('p',message));
 return box;
}
function chips(items){
 const grid=element('div','','keyword-chips');
 grid.append(...items.map((entry,index)=>element('span',sectionIcons[index%sectionIcons.length]+' '+entry)));
 return grid;
}
function checklist(items,interactive){
 const list=element('ul','','reflection-list');
 for(const value of items){
  const item=element('li','');
  if(interactive){
   const label=element('label',value);
   const check=element('input','');
   check.type='checkbox';
   label.prepend(check);
   item.append(label);
  }else item.append(element('span','✓','check-decoration'),element('span',value));
  list.append(item);
 }
 return list;
}
function illustration(key,className){
 const image=element('img','',className);
 image.src=artUrl(key);
 image.alt='';
 image.loading='lazy';
 return image;
}
function renderResult() {
 const {symbol}=reading;
 byId('result-title').textContent=symbol.title;
 byId('symbol-label').textContent=reading.name+'의 장부 · '+symbol.label;
 byId('symbol-tags').replaceChildren(...symbol.keywords.split(' · ').map((word,index)=>element('span',sectionIcons[index]+' '+word)));
 byId('symbol-image').src=artUrl(symbol.image);
 byId('symbol-image').alt=symbol.label;
 byId('offer-dedication').textContent=reading.name+' 님의 20장';

 byId('result-dialogue').textContent='허허, 찾았다. '+reading.call+', '+symbol.feature;
 renderElementSummary(byId('review-elements'),reading.chart.elements,{illustrated:true});
 renderReadingChart(byId('review-pillars'),null,reading.chart);
 byId('share-symbol-status').textContent='';
 byId('cards').replaceChildren(...reading.free.map((card,index)=>{
  const node=element('article','','card topic-'+(index+1));
  const header=element('header','','topic-heading');
  header.append(element('p',topicIcons[index]+' '+card.label,'tag'),element('h2',card.title));
  const image=illustration(card.art??topicArt[index],'card-art');
  const body=element('div','','topic-body');
  body.append(...card.segments.map(([title,line])=>{
   const part=element('section','','free-meaning');
   part.append(element('h3',title),element('p',line));
   return part;
  }));
  const echo=element('div','','reflection');
  echo.append(element('h3',index===0?'할매 말이 틀렸는지 봐라':'네 얘기 같으면 살짝 체크해 봐'),checklist(card.checks,true));
  const quote=inlineSpeech(card.closing,'smile');
  quote.classList.add('topic-closing');
  if(index===0)node.append(header,inlineSpeech(card.greeting,'welcome'),image,chips(card.keywords.split(' · ')),body,echo,quote);
  else if(index===1)node.append(header,inlineSpeech(card.greeting,'amused'),image,body,chips(card.keywords.split(' · ')),echo,quote);
  else if(index===2)node.append(image,header,chips(card.keywords.split(' · ')),inlineSpeech(card.greeting,'amused'),body,echo,quote);
  else if(index===3)node.append(header,inlineSpeech(card.greeting,'thoughtful'),body,image,chips(card.keywords.split(' · ')),echo,quote);
  else {
   const annual=element('div','','annual-breakdown');
   const signs=['◈','✦','♡','☾','✧','◇','◷'];
   annual.append(...reading.annualCards.map(({title,body},i)=>{
    const area=element('section','');
    area.append(element('h3',signs[i]+' '+title),element('p',body));
    return area;
   }));
   node.append(image,header,inlineSpeech(card.greeting,'thoughtful'),body,chips(card.keywords.split(' · ')),annual,echo,quote);
  }
  node.append(element('p',card.unlock,'chapter-hint'));
  return node;
 }));
 byId('reading-note').textContent=reading.notes.join(' ');
 byId('reading-note').hidden=reading.notes.length===0;
 byId('excerpt').textContent=reading.preview;
 byId('offer-chapters').replaceChildren(...reading.chapters.map(chapter=>element('li',chapter.title)));
 const monthButtons=reading.chapters.slice(8).map(({title,glimpse},index)=>{
  const button=element('button',(index+1)+'월');
  button.type='button';
  button.setAttribute('aria-pressed','false');
  button.setAttribute('aria-label',(index+1)+'월 장 제목 미리보기, 상세 해석 잠김');
  button.append(element('span','🔒','month-lock'));
  button.lastChild.setAttribute('aria-hidden','true');
  button.onclick=()=>{
   for(const choice of monthButtons)choice.setAttribute('aria-pressed',String(choice===button));
   byId('month-preview').textContent=title+(glimpse?' — '+glimpse:'')+' · 상세 풀이 잠김';
  };
  return button;
 });
 byId('calendar-grid').replaceChildren(...monthButtons);
 monthButtons[0].click();
 byId('offer-title').textContent=reading.call+', 할매 이야기가 좀 재미있었느냐?';
 byId('offer-focus').textContent='지금 들려준 건 네 장부의 첫 이야기란다. 어떤 일에서 네 재주가 돈이 되는지, 누구와 있으면 마음이 놓이는지, 2027년엔 어느 달을 눈여겨볼지. 아직 읽어 줄 이야기가 제법 남았구나.';
 show('result');
 document.querySelector('.result-cover').classList.add('opened');
 track('reading_complete');
}
function syncRequired(){
 const inputs=[...document.querySelectorAll('#required-items input')];
 const agreed=inputs.length>0&&inputs.every(check=>check.checked);
 byId('agree-all').setAttribute('aria-pressed',String(agreed));
 byId('agree-all').textContent=agreed?'구매 필수 5개 동의 해제':'구매 필수 5개에 동의';
}
async function submitBirth(input) {
 const submit=form.querySelector('button[type=submit]');
 if(submit.disabled) return;
 submit.disabled=true;
 byId('birth-error').hidden=true;
 try {
  birthStatus.showModal();
  if(!input.name?.trim()||!['male','female'].includes(input.gender))throw Error('이름과 성별을 확인해 주세요.');
  reading=await createReading(input);
  birth=input;
  if(!liveExperience){order.reset();syncRequired();}
  byId('birth-error').hidden=true;
  birthStatus.close();
  renderResult();
 } catch(error) {
  byId('birth-error').textContent=error.message;
  byId('birth-error').hidden=false;
 } finally {
  if(birthStatus.open) birthStatus.close();
  submit.disabled=false;
  if(!byId('birth-error').hidden) submit.focus();
 }
}
form.addEventListener('submit',event=>{
 event.preventDefault();
 const fields=Object.fromEntries(new FormData(form));
 submitBirth({...fields,name:fields.name,birthDate:[fields.year,fields.month,fields.day].join('-'),
  birthTime:fields.hour?fields.hour+':'+fields.minute:'',
  isLeapMonth:fields.calendarType==='lunar'&&fields.isLeapMonth==='true'});
});
for(const [i,sample] of examples.entries()){
 const button=element('button',(i+1)+' · '+sample.name+(sample.birthTime?'':' · 시간 모름'));
 button.type='button';
 button.onclick=()=>{
  const [year,month,day]=sample.birthDate.split('-');
  const [hour,minute]=sample.birthTime.split(':');
  for(const [key,value] of Object.entries({...sample,year,month,day,hour:hour||'',minute:minute||'00',isLeapMonth:'false'})){
   if(form.elements.namedItem(key))form.elements[key].value=value;
  }
  syncBirth();
  submitBirth(sample);
 };
 byId('samples').append(button);
}
function setConsent(value) {
 consent=value;
 try {
  localStorage.setItem(analyticsConsentKey,value);
  if(value==='no')sessionStorage.removeItem('halmae-campaign-v1');
  if(value==='yes'){
   const attribution=analyticsUtm(location.search);
   if(attribution)sessionStorage.setItem('halmae-v2-review-utm',JSON.stringify(attribution));
  }else sessionStorage.removeItem('halmae-v2-review-utm');
 } catch { /* Browsing, reading and mock purchase do not rely on storage. */ }
 syncConsentButtons();
 if(value==='yes'&&current==='hero')track('home_view');
}
if(liveExperience){
 const tags=analyticsUtm(location.search);
 const link=byId('analytics-policy');
 if(tags) link.hash=new URLSearchParams(Object.entries(tags).map(([key,value])=>['utm_'+key,value]));
 link.hidden=false;
}else{
 byId('accept').onclick=()=>setConsent('yes');
 byId('decline').onclick=()=>setConsent('no');
 syncConsentButtons();
}
function syncConsentButtons(){
 byId('accept').setAttribute('aria-pressed',String(consent==='yes'));
 byId('decline').setAttribute('aria-pressed',String(consent==='no'));
}
byId('share-symbol').onclick=async()=>{
 const status=byId('share-symbol-status');
 try{
  await navigator.clipboard.writeText('달명 · 할매의 운명방\n나의 자연 상징은 '+reading.symbol.label+'\nhttps://halmae.jector.kr/');
  status.textContent='이름과 생년월일 없이 공유 문구를 복사했어요.';
 }catch{
  status.textContent='복사를 허용하지 않는 브라우저예요.';
 }
};
byId('home').onclick=()=>show('hero');
for(const id of ['start','start-bottom'])byId(id).onclick=()=>{show('input');track('reading_start');};
byId('edit').onclick=()=>show('input');
if(!liveExperience)byId('edit-order').onclick=byId('edit').onclick;
async function checkout() {
 track('purchase_click');
 if(liveExperience){
  const {saveBirthDraft}=await import('../birth-handoff.js');
  saveBirthDraft(birth);
  location.assign('/checkout.html');
  return;
 }
 const calendar=birth.calendarType==='lunar'?'음력'+(birth.isLeapMonth?' 윤달':''):'양력';
 byId('birth-summary').textContent=[birth.name?.trim(),calendar,birth.birthDate,birth.birthTime||'시간 모름'].filter(Boolean).join(' · ');
 show('checkout');
}
byId('buy').onclick=byId('sticky-buy').onclick=checkout;
if(!liveExperience){
byId('sample-order').onclick=()=>{
 order.elements.phone.value='010-0000-0000';
 order.elements.email.value='sample@example.com';
};
const required=requiredLabels.map(text=>{
 const label=element('label',text,'check');
 const check=document.createElement('input');
 check.type='checkbox';
 check.required=true;
 label.prepend(check);
 byId('required-items').append(label);
 check.addEventListener('change',syncRequired);
 check.addEventListener('invalid',()=>{byId('required').open=true;});
 return check;
});

byId('agree-all').onclick=()=>{
 const checked=!required.every(check=>check.checked);
 required.forEach(check=>{check.checked=checked;});
 syncRequired();
};
order.onsubmit=event=>{event.preventDefault();show('payment');};
byId('cancel').onclick=()=>{
 order.reset();
 syncRequired();
 show('result');
 showOffer();
};
byId('payment-cancel').onclick=()=>show('checkout');

function renderChapter(index,focus=true) {
 chapterIndex=index;
 const entry=reading.chapters[index];
 const chapter=byId('chapter');
 chapter.dataset.layout=index>=8?'month':['identity','skill','skill','money','bond','bond','year','year'][index];
 const header=element('header','','chapter-head');
 const sequence=element('p','제'+(index+1)+'장 / 총 '+reading.chapters.length+'장','tag');
 header.append(element('p','달명의 프리미엄 운명장부','chapter-series'),sequence,element('h2',entry.title));
 const art=illustration(entry.art,'chapter-art');
 art.loading='eager';
 const spoken=inlineSpeech(entry.lead,index===3?'amused':index>=8?'thoughtful':'welcome');
 const body=element('div','','chapter-sections');
 for(const [n,item] of entry.sections.entries()){
  const section=element('section','','chapter-section');
  section.append(element('h3',sectionIcons[n%sectionIcons.length]+' '+item.title),element('p',item.body));
  if(item.items.length)section.append(checklist(item.items,false));
  body.append(section);
 }
 const closing=element('aside','','chapter-closing');
 closing.append(element('h3',index>=8?'이달의 할매 한마디':'할매의 마지막 한마디'),inlineSpeech(entry.closing,'smile'));
 const notes=element('details','','reading-evidence');
 if(entry.evidence?.length){
  notes.append(element('summary','내 사주 풀이 근거 보기'),...entry.evidence.map(part=>element('p',part.body,'muted')));
 }
 const nextTitle=reading.chapters[index+1]?.title;
 chapter.replaceChildren(header,art,spoken,...(entry.keywords.length?[chips(entry.keywords)]:[]),body,closing,...(entry.evidence?.length?[notes]:[]),
  element('p',nextTitle?'다음 장 · '+nextTitle:'달명이 네 이야기를 다 읽었다.','chapter-hint'));
 byId('prev').disabled=index===0;
 byId('next').disabled=index===reading.chapters.length-1;
 if(focus)chapter.focus();
}
byId('approve').onclick=()=>{
 order.reset();
 syncRequired();
 byId('chapter-list').replaceChildren(...reading.chapters.map(({title},index)=>{
  const item=document.createElement('li');
  const button=element('button',title);
  button.type='button';
  button.onclick=()=>{byId('toc').open=false;renderChapter(index);};
  item.append(button);
  return item;
 }));
 byId('toc').open=false;
 byId('book-handoff').textContent='자, '+reading.name+'. 네 장부는 이제 네 손에 있단다. 궁금한 장부터 펼쳐 보렴.';
 byId('book-dedication').textContent=reading.name+' 님을 위한 한 권';
 show('book');
 renderChapter(0,false);
};
byId('toc-open').onclick=()=>{byId('toc').open=!byId('toc').open;if(byId('toc').open)byId('toc').querySelector('summary').focus();};
byId('year-open').onclick=()=>renderChapter(7);
byId('prev').onclick=()=>renderChapter(chapterIndex-1);
byId('next').onclick=()=>renderChapter(chapterIndex+1);
byId('return-free').onclick=()=>show('result');
syncBirth();
}
show('hero',false);
