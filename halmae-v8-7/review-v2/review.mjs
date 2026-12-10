import {createReading, examples} from './reading.mjs';
import {analyticsConsentKey, analyticsUtm, recordFunnel} from '../purchase.js';

const byId = id => document.getElementById(id);
const views = document.querySelectorAll('.view');
const form = byId('birth');
const order = byId('order');
const price = new Intl.NumberFormat('ko-KR').format(18900)+'원';
const format = value => String(value).padStart(2,'0');
const stage = {hero:'home_view',checkout:'checkout_view'};
const topicArt = ['final-year.webp','final-work.webp','final-money.webp','final-love.webp','final-year.webp'];
const topicIcons = ['☾','✦','◈','♡','◷'];
const topicOpenings = [
 '이 첫 장부터 보자. 네가 평소에 어떻게 마음을 쓰는지 보이는구나.',
 '이번엔 네 손이 제일 잘하는 일을 들춰 보자꾸나.',
 '돈이 들고 나는 자리는 네 생활에서 찾을 수 있단다.',
 '좋아하는 마음이 들면 어떤 말부터 나오는지 보자꾸나.',
 '이제 내년 장을 펼쳐 보자. 네가 눈여겨볼 대목을 짚어 주마.',
];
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
 byId('consent').hidden=view!=='hero'||consent!==null;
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
  if(entries.some(entry=>entry.isIntersecting))track('preview_view');
 },{threshold:.15});
 observer.observe(byId('preview'));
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

function renderResult() {
 const {symbol}=reading;
 byId('result-title').textContent=symbol.title;
 byId('symbol-label').textContent=reading.name+'의 장부 · '+symbol.label;
 byId('symbol-tags').replaceChildren(...symbol.keywords.split(' · ').map((word,index)=>element('span',['✦','☾','◈','◇'][index]+' '+word)));
 const symbolUrl=new URL('../art/'+symbol.image+'.webp',import.meta.url).href;
 byId('symbol-image').src=symbolUrl;
 byId('symbol-image').alt=symbol.label;
 byId('offer-dedication').textContent=reading.name+' 님의 20장';
 byId('result-dialogue').textContent=symbol.quip;
 byId('cards').replaceChildren(...reading.free.map((card,index)=>{
  const node=element('article','','card');
  const art=element('img','','card-art');
  art.src=new URL('../art/'+(index===0?symbol.image+'.webp':topicArt[index]),import.meta.url).href;
  art.alt='';
  art.loading='lazy';
  const reflection=element('div','','reflection');
  const label=element('label',card.reflection);
  const check=element('input','');
  check.type='checkbox';
  label.prepend(check);
  reflection.append(label);
  const icon=element('span',topicIcons[index],'topic-icon');
  icon.setAttribute('aria-hidden','true');
  const category=element('p',card.label,'tag');
  category.prepend(icon);
  const [lead,...body]=card.paragraphs;
  const keywords=element('div','','keyword-chips');
  keywords.append(...card.keywords.split(' · ').map(word=>element('span',word)));
  node.classList.add('topic-'+(index+1));
  node.append(category,element('h2',index===0?'할매가 장부에서 발견한 너의 이야기':card.title),art,keywords,
   element('p',topicOpenings[index],'speech'),element('p',lead,'card-lead'),
   ...body.map(text=>element('p',text)));
  if(index===0)node.append(element('p',symbol.story,'tale'),element('p','달명 세계관 속 짧은 이야기','tale-caption'));
  node.append(reflection,element('p',card.unlock,'chapter-hint'));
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
 byId('offer-focus').textContent='여기까지는 네 장부에서 먼저 펼친 이야기란다. 남은 장에는 돈과 인연, 그리고 ‘'+reading.annualTopic+'’ 이야기가 더 있어.';
 show('result');
 document.querySelector('.result-cover').classList.add('opened');
 track('reading_complete');
}
function submitBirth(input) {
 try {
  if(!input.name?.trim()||!['male','female'].includes(input.gender))throw Error('이름과 성별을 확인해 주세요.');
  reading=createReading(input);
  birth=input;
  order.reset();
  syncRequired();
  byId('birth-error').hidden=true;
  renderResult();
 } catch(error) {
  byId('birth-error').textContent=error.message;
  byId('birth-error').hidden=false;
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
 byId('consent').hidden=true;
 if(value==='yes'&&current==='hero')track('home_view');
}
byId('accept').onclick=()=>setConsent('yes');
byId('decline').onclick=()=>setConsent('no');
byId('analytics-settings').onclick=()=>{
 byId('consent').hidden=false;
 byId('consent').scrollIntoView({block:'center'});
 byId('accept').focus({preventScroll:true});
};
byId('home').onclick=()=>show('hero');
byId('start').onclick=()=>{show('input');track('reading_start');};
byId('edit').onclick=byId('edit-order').onclick=()=>show('input');
function checkout() {
 track('purchase_click');
 const calendar=birth.calendarType==='lunar'?'음력'+(birth.isLeapMonth?' 윤달':''):'양력';
 byId('birth-summary').textContent=[birth.name?.trim(),calendar,birth.birthDate,birth.birthTime||'시간 모름'].filter(Boolean).join(' · ');
 show('checkout');
}
byId('buy').onclick=byId('sticky-buy').onclick=checkout;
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
function syncRequired(){
 const agreed=required.every(check=>check.checked);
 byId('agree-all').setAttribute('aria-pressed',String(agreed));
 byId('agree-all').textContent=agreed?'구매 필수 5개 동의 해제':'구매 필수 5개에 동의';
}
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
 const {title,paragraphs}=reading.chapters[index];
 byId('chapter').replaceChildren(element('p',(index+1)+'장 / 20장','tag'),element('h2',title),
  ...paragraphs.map(text=>element('p',text)));
 byId('prev').disabled=index===0;
 byId('next').disabled=index===reading.chapters.length-1;
 if(focus)byId('chapter').focus();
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
show('hero',false);
