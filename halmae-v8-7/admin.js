import {analyticsOptOutKey} from './purchase.js';
const byId=id=>document.getElementById(id);
const status=byId('status');
const pane=byId('console');
const login=byId('login');
const endpoint='/.netlify/functions/admin';
let session=null;
let data=null;
let selected=null;
const won=new Intl.NumberFormat('ko-KR');
const amount=value=>Number.isFinite(value)?won.format(value)+'원':'—';
const element=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});

async function api(body){
 const response=await fetch(endpoint,body?{method:'POST',headers:{'Content-Type':'application/json',
  ...(session?{'X-CSRF-Token':session.csrf}:{})},body:JSON.stringify(body),cache:'no-store'}:{cache:'no-store'});
 const result=await response.json();
 if(result.loginRequired){
  byId('mfa-field').hidden=!result.mfaRequired;
  login.elements.code.required=result.mfaRequired;
  throw Error('로그인이 필요합니다.');
 }
 if(!response.ok) throw Error(result.error);
 return result;
}
function fill(id,rows,empty){
 const parent=byId(id);
 parent.replaceChildren(...(rows.length?rows.map(cells=>{
  const div=element('div','');
  div.className='entry';
  div.append(...cells.map((cell,index)=>element(index===0?'strong':'span',String(cell??'—'))));
  return div;
 }):[element('p',empty)]));
}
async function refresh(){
 byId('export').disabled=true;
 data=null;
 try {
  data=await api({action:'dashboard'});
  fill('orders',data.list.map(row=>[row.orderId,row.financialStatus??row.status,amount(row.amount),row.issuance]),'표시할 주문이 없습니다.');
  const {totals,salesScope,products}=data;
  const scope={production:'정식 운영',pilot:'파일럿 검수',test:'테스트'}[salesScope];
  fill('sales-total',[[scope,'결제 '+totals.count+'건','총매출 '+amount(totals.gross),
   '취소·환불 '+amount(totals.refund),'순매출 '+amount(totals.net)],
   ...Object.entries(products??{}).map(([version,item])=>[
    version==='dalmyeong-2-2027'?'프리미엄 20장':version==='legacy'?'기존 26장':'상품 확인 필요',
    '결제 '+item.count+'건','총매출 '+amount(item.gross),'취소·환불 '+amount(item.refund),'순매출 '+amount(item.net),
   ])],'');
  byId('settlement-note').textContent='검증된 정산 예정액·실제 정산액 자료가 없습니다.'+
   (totals.undatedRefund?' 일자 미확인 환불 '+amount(totals.undatedRefund)+'은 전체 합계에 포함됩니다.':'');
  fill('sales',[...Object.entries(data.daily),...Object.entries(data.monthly)].sort(([a],[b])=>b.localeCompare(a))
   .map(([day,row])=>[day,'승인 '+amount(row.gross),'환불 '+amount(row.refund)]),'집계할 운영 거래가 없습니다.');
  fill('issues',data.issues.map(row=>[row.orderId,row.financialStatus??row.issuance,row.mail]),'표시할 점검 주문이 없습니다.');
  byId('retention').textContent=data.retention?'최근 삭제 작업 '+(data.retention.erased??0)+'건 · 재시도 필요 '+data.retention.failed+'건':'아직 삭제 작업 기록이 없습니다.';
  if(data.truncated) status.textContent='일부 자료만 조회됐습니다. 이 화면의 집계를 전체 정산에 사용하지 마세요.';
 } finally { byId('export').disabled=false; }
}
async function start(){
 session=await api();
 pane.hidden=false;
 login.hidden=true;
 byId('campaign-tools').hidden=!session.campaignsEnabled;
 byId('mode').textContent=session.mode==='live'?'운영 환경':'프리뷰 환경';
 byId('support').elements.action.querySelector('[value="refund"]').disabled=!session.refundsEnabled;
 for(const action of ['reconcile','withdraw-recovery','erase']){
  byId('support').elements.action.querySelector('[value="'+action+'"]').disabled=session.mode!=='live';
 }
 byId('retry-retention').hidden=session.mode!=='live';
 byId('migrate').hidden=session.mode!=='live';
 byId('legal-tools').hidden=session.mode!=='live';
 await refresh();
}
async function run(control,work){
 control.disabled=true;
 status.textContent='';
 try {await work();}
 catch(error){status.textContent=error.message||'요청을 처리하지 못했습니다.';}
 finally {control.disabled=false;}
}
login.addEventListener('submit',event=>{
 event.preventDefault();
 run(event.submitter,async()=>{
  const password=login.elements.password.value;
  const code=login.elements.code.value;
  login.reset();
  await api({action:'login',password,code});
  await start();
 });
});
byId('refresh').addEventListener('click',event=>run(event.currentTarget,refresh));
byId('logout').addEventListener('click',event=>run(event.currentTarget,async()=>{
 await api({action:'logout'});
 location.reload();
}));
byId('lookup').addEventListener('submit',event=>{
 event.preventDefault();
 const form=event.currentTarget;
 run(event.submitter,async()=>{
  selected=null;
  byId('support').hidden=true;
  byId('order-result').textContent='';
  selected=await api({action:'lookup',orderId:form.elements.orderId.value.trim()});
  byId('order-result').textContent=selected.orderId+' · '+selected.status+' · '+amount(selected.amount)+
   (selected.recoveryAvailable?' · 복구 등록됨':' · 복구 등록 없음');
  byId('support').reset();
  syncFields();
  byId('support').hidden=false;
 });
});
function syncFields(){
 const action=byId('support').elements.action.value;
 for(const [name,visible] of [['email',action==='resend'],['reason',action==='refund'],
  ['confirmation',['refund','erase','withdraw-recovery'].includes(action)]]){
  byId(name==='confirmation'?'confirm-field':name+'-field').hidden=!visible;
  byId('support').elements[name].required=visible;
 }
}
byId('support').elements.action.addEventListener('change',syncFields);
byId('support').addEventListener('submit',event=>{
 event.preventDefault();
 const form=event.currentTarget;
 run(event.submitter,async()=>{
  const fields=Object.fromEntries(new FormData(form));
  const result=await api({...fields,orderId:selected.orderId});
  form.elements.email.value='';
  form.elements.reason.value='';
  form.elements.confirmation.value='';
  await refresh();
  if(!data.truncated){
   status.textContent=result.accepted?'등록 정보가 일치하면 복구 메일을 보냅니다.':result.status?'거래 상태 '+result.status:'작업을 처리했습니다.';
  }
 });
});
byId('retry-retention').addEventListener('click',event=>run(event.currentTarget,async()=>{
 const result=await api({action:'retry-retention'});
 status.textContent='삭제 '+result.erased+'건 · 재시도 필요 '+result.failed+'건';
 await refresh();
}));
byId('migrate').addEventListener('click',event=>run(event.currentTarget,async()=>{
 const result=await api({action:'migrate-finance'});
 status.textContent='복사 '+result.copied+'건 · 기존 '+result.alreadyPresent+'건 · 불일치 '+result.mismatch+'건';
}));
byId('compare').addEventListener('submit',event=>{
 event.preventDefault();
 run(event.submitter,async()=>{
  const {csv,from,to}=event.currentTarget.elements;
  if(Boolean(from.value)!==Boolean(to.value)) throw Error('시작일과 종료일을 모두 입력해 주세요.');
  const [header,...lines]=csv.value.trim().split(/\r?\n/);
  if(header!=='orderId,balanceAmount,transactionKey') throw Error('CSV 첫 줄을 확인해 주세요.');
  const rows=lines.map(line=>{
   const [orderId,balance,transactionKey,...rest]=line.split(',');
   if(rest.length || !/^\d+$/.test(balance??'') || !transactionKey) throw Error('CSV 거래 줄의 형식을 확인해 주세요.');
   return {orderId,balanceAmount:Number(balance),transactionKey};
  });
  const result=await api({action:'compare',rows,...(from.value?{scope:{from:from.value,to:to.value}}:{})});
  fill('mismatches',result.issues.map(row=>[row.orderId,row.issue]),'입력한 거래에서 불일치를 찾지 못했습니다.');
 });
});
byId('contract-reissue').addEventListener('submit',event=>{
 event.preventDefault();
 const form=event.currentTarget;
 run(event.submitter,async()=>{
  const fields=Object.fromEntries(new FormData(form));
  const documentCopy=await api({action:'contract-reissue',...fields,identityVerified:form.elements.identityVerified.checked});
  const url=URL.createObjectURL(new Blob([JSON.stringify(documentCopy,null,2)],{type:'application/json;charset=utf-8'}));
  const link=document.createElement('a');
  link.href=url;link.download='halmae-contract.json';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  form.reset();
  status.textContent='재교부용 사본을 준비했습니다. 확인한 고객 전달 경로를 사용해 주세요.';
 });
});
for(const action of ['legal-index','legal-hold']){
 byId(action).addEventListener('submit',event=>{
  event.preventDefault();
  const form=event.currentTarget;
  const data=Object.fromEntries(new FormData(form));
  if(action==='legal-hold') data.hold=data.hold==='yes';
  run(event.submitter,async()=>{
   await api({action,...data});
   status.textContent='보존 설정을 적용했습니다.';
   form.reset();
  });
 });
}
byId('export').addEventListener('click',event=>run(event.currentTarget,async()=>{
 if(!data||data.truncated) throw Error('자료를 모두 불러온 뒤 저장해 주세요.');
 const columns=['orderId','status','amount','balanceAmount','approvedAt','transactionKey'];
 downloadCsv('halmae-transactions.csv',columns,data.finance);
}));
function downloadCsv(filename,columns,rows){
 const cell=value=>'"'+String(typeof value==='number'?value:String(value??'').replace(/^[=+\-@\t\r\n]/,"'$&")).replaceAll('"','""')+'"';
 const lines=[columns.join(','),...rows.map(row=>columns.map(key=>cell(row[key])).join(','))];
 const url=URL.createObjectURL(new Blob(['\ufeff'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'}));
 const link=element('a','');
 link.href=url;link.download=filename;link.click();
 setTimeout(()=>URL.revokeObjectURL(url),2000);
}
byId('campaign-spend').addEventListener('submit',event=>{
 event.preventDefault();
 const {source,medium,campaign,spend}=Object.fromEntries(new FormData(event.currentTarget));
 run(event.submitter,async()=>{
  await api({action:'campaign-spend',attribution:{source,medium,campaign},spend:Number(spend)});
  status.textContent='캠페인 누적 광고비를 저장했습니다.';
 });
});
const campaignStages={
 home_view:'홈페이지 방문',reading_start:'무료 사주 시작',reading_complete:'정보 입력 완료',reading_view:'무료 풀이 열람',
 preview_view:'유료 장부 미리보기',purchase_click:'구매 클릭',checkout_view:'주문서 진입',
 payment_request:'결제 요청',payment_approved:'결제 완료',payment_canceled:'미승인 결제 요청 취소',
 payment_request_error:'결제 요청 응답 확인 실패',
};
const platforms={instagram:'인스타그램',facebook:'페이스북',youtube:'유튜브',naver_clip:'네이버 클립',direct:'직접 접속',other:'기타·미확인'};
const rate=value=>value===null?'—':(value*100).toFixed(2)+'%';
function campaignResult(){
 return api({action:'campaign-export',period:byId('campaign-period').value});
}
function campaignLabel(attribution){
 if(typeof attribution==='string') return platforms[attribution];
 return attribution ? [attribution.source,attribution.medium,attribution.campaign].join(' / ') : '출처 미확인 거래';
}
byId('campaign-refresh').addEventListener('click',event=>run(event.currentTarget,async()=>{
 const {rows,platforms:channels,total,truncated,historical,collectionActive}=await campaignResult();
 byId('campaign-note').textContent=truncated?'집계 한도에 도달해 일부 기록만 표시합니다.':
  (collectionActive?'수집 중 · ':'수집 중단 · ')+'구매 전환율 '+rate(total.conversion)+' · 조회 기간에 방문과 결제 완료가 모두 연결된 세션 기준. 미리보기는 건너뛸 수 있습니다.';
 fill('campaign-funnel',Object.entries(campaignStages).map(([key,label])=>[label,
  '이벤트 '+total.events[key], '세션 '+total.sessions[key],
  ...(Number.isFinite(total.dropoff[key])?['직전 단계 이후 미도달 '+total.dropoff[key]]:[])]),'수집 기록이 없습니다.');
 fill('campaign-history',historical.filter(day=>Object.keys(day.statistics??{}).length).map(day=>[day.date+' 보존 통계',
  ...Object.entries(day.statistics).map(([key,row])=>campaignStages[key]+' '+row.events+'회 / 일별 세션 '+row.sessions)]),
  '보존된 일별 통계가 없습니다.');
 fill('campaign-performance',[{...total,label:'전체 · 검수 제외'},...channels,...rows].map(row=>[row.label??campaignLabel(row.attribution),
  '방문 '+row.sessions.home_view, '승인 '+row.approved, '전환 '+rate(row.conversion),
  ...(row.attribution?.source==='internal_qa'?Object.entries(campaignStages).map(([stage,label])=>label+' '+row.events[stage]+'회 / 세션 '+row.sessions[stage]):[]),
  '총매출 '+amount(row.gross),'취소·환불 '+amount(row.refund),'순매출 '+amount(row.netSales),
  '광고비 '+(row.spend===null?'—':amount(row.spend)),'순매출 ÷ 광고비 '+rate(row.roas)]),'수집 기록이 없습니다.');
}));
for(const [id,enabled] of [['campaign-pause',false],['campaign-resume',true]]){
 byId(id).addEventListener('click',event=>run(event.currentTarget,async()=>{
  await api({action:'campaign-collection',enabled});
  byId('campaign-note').textContent=enabled?'분석 수집을 시작했습니다.':'새 분석 수집을 중단했습니다.';
 }));
}
byId('campaign-exclude').addEventListener('click',event=>{
 try{
  const disabled=localStorage.getItem(analyticsOptOutKey)!=='1';
  if(disabled) localStorage.setItem(analyticsOptOutKey,'1');
  else localStorage.removeItem(analyticsOptOutKey);
  event.currentTarget.textContent=disabled?'이 브라우저의 운영자 방문 수집 재개':'이 브라우저의 운영자 방문 제외';
  byId('campaign-note').textContent=disabled?'이 브라우저의 향후 방문이 제외됩니다.':'이 브라우저의 방문 수집을 재개했습니다.';
 }catch{byId('campaign-note').textContent='브라우저 저장소를 사용할 수 없습니다.';}
});
byId('campaign-export').addEventListener('click',event=>run(event.currentTarget,async()=>{
 const {rows,platforms:channels,total,truncated}=await campaignResult();
 if(truncated) throw Error('집계 한도를 초과해 CSV를 저장할 수 없습니다.');
 const keys=Object.keys(campaignStages);
 const columns=['scope','source','medium','campaign',...keys,...keys.map(key=>key+'_sessions'),
  ...keys.slice(1).map(key=>key+'_prior_dropoff'),'conversion','approved','gross','refund','netSales','spend','roas'];
 const csvRow=(row,scope)=>({scope,...(typeof row.attribution==='string'?{source:row.attribution}:row.attribution),...row.events,
  ...Object.fromEntries(keys.map(key=>[key+'_sessions',row.sessions[key]])),
  ...Object.fromEntries(keys.slice(1).map(key=>[key+'_prior_dropoff',row.dropoff[key]])),
  ...Object.fromEntries(columns.slice(-7).map(key=>[key,row[key]]))});
 downloadCsv('halmae-campaigns.csv',columns,[csvRow(total,'all'),...channels.map(row=>csvRow(row,'platform')),
  ...rows.map(row=>csvRow(row,'campaign'))]);
}));
start().catch(error=>{if(error.message.includes('비활성화')) status.textContent=error.message;});
