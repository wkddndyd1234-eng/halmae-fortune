import {analyticsConsentKey,analyticsUtm} from './purchase.js';

const status=document.querySelector('#analytics-choice');
function changeConsent(value){
 try{
  if(value){
   localStorage.setItem(analyticsConsentKey,value);
   if(value==='no') sessionStorage.removeItem('halmae-campaign-v1');
  }
  const consent=localStorage.getItem(analyticsConsentKey)==='yes';
  const tags=analyticsUtm(location.hash.slice(1));
  document.querySelector('#analytics-return').href=consent&&tags
    ? '/?'+new URLSearchParams(Object.entries(tags).map(([key,value])=>['utm_'+key,value])) : '/';
  status.textContent=consent?'현재 분석 수집에 동의했습니다.':'현재 분석 수집에 동의하지 않은 상태입니다.';
 }catch{
  status.textContent='이 브라우저에서 분석 설정을 저장할 수 없습니다. 동의 정보에 접근할 수 없으면 수집하지 않습니다.';
 }
}

const local=document.querySelector('#analytics-local');
const overseas=document.querySelector('#analytics-overseas');
document.querySelector('#analytics-accept').onclick=()=>changeConsent(local.checked&&overseas.checked?'yes':'no');
document.querySelector('#analytics-decline').onclick=()=>{local.checked=overseas.checked=false;changeConsent('no');};
changeConsent();
