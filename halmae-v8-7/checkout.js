import {calculateSaju,normalizeBirth} from './saju.mjs';
import {renderLedgerPreview} from './ledger-preview-view.js';
import {readBirthDraft,saveBirthDraft,todayInKorea} from './birth-handoff.js';
import {recordConversion,recordFunnel,post,checkoutKey,forgetCheckout,rememberOrder,checkoutAttempt,forgetCheckoutAttempt,payappAttempt,forgetPayappAttempt,visitCampaign} from '/purchase.js';

const form = document.querySelector('#form');
const msg = document.querySelector('#msg');
const buy = document.querySelector('#buy');
const admin = document.querySelector('#admin');
const adminPanel = document.querySelector('#preview-admin');
const next = document.querySelector('#next');
const issue = document.querySelector('#issue');
const endpoint = '/.netlify/functions/';
let adminOrderId;
let busy = false;
let live = false;
let approvedPolicyVersion;
let approvedPolicyDigest;
let checkoutProduct;

form.elements.birthDate.max = todayInKorea();
const calendarType=form.elements.calendarType;
const leapMonth=form.elements.isLeapMonth;
const birthConfirmed=form.elements.birthConfirmed;
const birthSummary=document.querySelector('#birth-summary');
const checkRequired=document.querySelector('#check-required');
const requiredDetail=document.querySelector('#required-detail');
requiredDetail.addEventListener('invalid',()=>{requiredDetail.open=true;},true);
const requiredFields=['birthConfirmed','consent','termsAccepted','withdrawalAcknowledged','immediateDelivery']
 .map(name=>form.elements[name]);
function syncRequired(){
  const all=requiredFields.every(field=>!field.disabled&&field.checked);
  checkRequired.disabled=birthConfirmed.disabled;
  checkRequired.setAttribute('aria-pressed',String(all));
  checkRequired.textContent=all?'필수 구매 조건 동의 해제':'필수 구매 조건 5개에 동의';
}
checkRequired.addEventListener('click',()=>{
  const checked=checkRequired.getAttribute('aria-pressed')!=='true';
  for(const field of requiredFields){
    if(field.disabled||field.checked===checked) continue;
    field.checked=checked;
    field.dispatchEvent(new Event('change',{bubbles:true}));
  }
});
for(const field of requiredFields) field.addEventListener('change',syncRequired);
let confirmedBirth;
function currentBirth(){
  const {name,birthDate,birthTime,gender}=form.elements;
  if(!gender.value || ![name,birthDate,birthTime].every(field=>field.validity.valid)) return null;
  return {name:name.value.trim(),...normalizeBirth({birthDate:birthDate.value,birthTime:birthTime.value,
    gender:gender.value,calendarType:calendarType.value,isLeapMonth:leapMonth.value==='true'})};
}
function updateBirthConfirmation(){
  let birth, message;
  try {birth=currentBirth();}
  catch(error){message=error.message;}
  const snapshot=birth?JSON.stringify(birth):undefined;
  if(snapshot!==confirmedBirth){
    birthConfirmed.checked=false;
    if(confirmedBirth) forgetCheckoutAttempt();
    confirmedBirth=undefined;
  }
  birthConfirmed.disabled=!birth;
  syncRequired();
  if(!birth){
    birthSummary.textContent=message||'생년월일과 성별을 선택하면 확인할 정보를 표시해요.';
    return snapshot;
  }
  const calendar=birth.calendarType==='solar'?'양력':birth.isLeapMonth?'음력 윤달':'음력 평달';
  const converted=birth.calendarType==='lunar'? ' · 양력 환산 '+birth.solarDate:'';
  birthSummary.replaceChildren(...[
    `${birth.name||'손님'} · ${birth.gender==='male'?'남성':'여성'}`,
    `${calendar} ${birth.birthDate}`,
    birth.birthTime||'출생 시각 미상',
    ...(converted?['양력 환산 '+birth.solarDate]:[]),
  ].map(text=>Object.assign(document.createElement('span'),{textContent:text})));
  return snapshot;
}
birthConfirmed.addEventListener('change',()=>{
  if(!birthConfirmed.checked){confirmedBirth=undefined;return;}
  const snapshot=updateBirthConfirmation();
  confirmedBirth=snapshot;
  birthConfirmed.checked=Boolean(snapshot);
  syncRequired();
});
function updateCalendar(){
  const lunar=calendarType.value==='lunar';
  const date=form.elements.birthDate;
  date.type=lunar?'text':'date';
  if(lunar){
    date.placeholder='YYYY-MM-DD';
    date.pattern='[0-9]{4}-[0-9]{2}-[0-9]{2}';
  }else{
    date.removeAttribute('placeholder');
    date.removeAttribute('pattern');
    leapMonth.value='false';
  }
  document.querySelector('#checkout-leap').hidden=!lunar;
  updatePreview();
  updateBirthConfirmation();
}
calendarType.addEventListener('change',updateCalendar);
leapMonth.addEventListener('change',updatePreview);
const draft = readBirthDraft();
const prefill = document.querySelector('#prefill');
const birthFields = document.querySelector('#checkout-birth-fields');
birthFields.addEventListener('invalid',()=>{birthFields.open=true;},true);
function applyBirthDraft(){
  if(!draft) return;
  calendarType.value=draft.calendarType;
  updateCalendar();
  for(const [key,value] of Object.entries(draft)) if(form.elements[key]) form.elements[key].value=value;
  prefill.hidden=false;
  birthFields.open=false;
  updateCalendar();
}
applyBirthDraft();
if(!draft) updateCalendar();
// Safari can restore older native input values after checkout loads. Reapply a
// fresh handoff once on navigation, without overriding subsequent user edits.
window.addEventListener('pageshow',event=>{
  if(!event.persisted && draft) applyBirthDraft();
});

function updatePreview() {
  const {birthDate,birthTime,gender} = form.elements;
  let saju;
  if(birthDate.validity.valid && birthTime.validity.valid){
    try { saju=calculateSaju({birthDate:birthDate.value,birthTime:birthTime.value,gender:gender.value,calendarType:calendarType.value,isLeapMonth:leapMonth.value==='true'}); }
    catch { /* Incomplete or unsupported input shows the example. */ }
  }
  renderLedgerPreview(document.querySelector('#checkout-preview'),saju);
}
form.elements.birthDate.addEventListener('input',updatePreview);
form.elements.birthTime.addEventListener('input',updatePreview);
form.elements.birthTime.addEventListener('change',updatePreview);
form.elements.gender.addEventListener('change',updatePreview);
for(const name of ['name','birthDate','birthTime','gender','isLeapMonth']){
  form.elements[name].addEventListener('input',()=>{
    forgetCheckoutAttempt();
    updateBirthConfirmation();
  });
  form.elements[name].addEventListener('change',updateBirthConfirmation);
}
calendarType.addEventListener('input',forgetCheckoutAttempt);
form.elements.relationship.addEventListener('input',()=>{forgetCheckoutAttempt();forgetPayappAttempt();});
updatePreview();

recordConversion('checkout_view');
recordFunnel('checkout_view');
document.querySelector('#checkout-sample').addEventListener('toggle',event=>{
  if(event.currentTarget.open) recordFunnel('preview_view');
});
let payapp=false;
fetch(endpoint+'payment',{cache:'no-store'})
  .then(response => {if(!response.ok) throw Error('Checkout unavailable');return response.json();})
  .then(({enabled,recoveryEnabled,adminPreview,paymentMode,provider,legal,policyVersion,policyDigest,product}) => {
    live=paymentMode==='live';
    payapp=live&&enabled&&provider==='payapp';
    document.querySelector('#payapp-fields').hidden=document.querySelector('#payapp-fields').disabled=!payapp;
    const provision=document.querySelector('#payapp-provision');
    provision.hidden=provision.disabled=!payapp;
    if(live && enabled){
      approvedPolicyVersion=policyVersion;
      approvedPolicyDigest=policyDigest;
      document.querySelector('#immediate-delivery').hidden=false;
      form.elements.immediateDelivery.disabled=false;
      form.elements.immediateDelivery.required=true;
      document.querySelector('#withdrawal-ack').hidden=false;
      form.elements.withdrawalAcknowledged.disabled=false;
      form.elements.withdrawalAcknowledged.required=true;
      document.querySelector('#terms-acceptance').hidden=false;
      document.querySelector('#checkout-withdrawal-notice').hidden=false;
      form.elements.termsAccepted.disabled=false;
      form.elements.termsAccepted.required=true;
      for(const [id,url] of Object.entries(legal)) for(const link of document.querySelectorAll('a[href="/'+id+'.html"]')) link.href=url;
      document.querySelector('#consent-copy').textContent='을 읽었고 장부 발급을 위한 정보 처리에 동의합니다.';
      if(product && product.version!=='legacy'){
        document.querySelector('#checkout-relationship').hidden=false;
        form.elements.relationship.value=draft?.relationship??'unspecified';
      }
    }
    checkoutProduct=product;
    if(product){
      const price=new Intl.NumberFormat('ko-KR').format(product.amount)+'원';
      document.querySelector('.checkout-cover h1').textContent=product.name;
      document.querySelector('#checkout-total strong').textContent=price;
      document.querySelector('#checkout-total span').textContent=product.chapters+'장 · '+product.days+'일 열람 · 한 번 결제';
      document.querySelector('#immediate-delivery span').textContent='결제 승인 즉시 장부 '+product.chapters+'장 제공을 요청합니다.';
      buy.textContent=price+' 카드 결제하기';
      document.querySelector('#checkout-sample').hidden=true;
    }
    if(payapp){
      requiredDetail.open=false;
      checkRequired.hidden=false;
      document.querySelector('#required-scope').hidden=false;
      syncRequired();
    }
    if(live){
      document.querySelector('#recent-preview').hidden=false;
      document.querySelector('#recent-preview').textContent='주문 확인 및 장부 다시 보기';
      document.querySelector('#recover').textContent='이메일로 장부 복구';
    }
    if (!live && adminPreview) {
      adminPanel.hidden = false;
      admin.disabled = false;
    }
    if ((enabled || live) && recoveryEnabled) {
      document.querySelector('#recovery-options').hidden = false;
      document.querySelector('#recover').hidden = false;
      updateRecoveryFields();
    }
    if(!enabled) document.querySelector('#availability').textContent='현재 신규 주문을 받을 수 없어요. 잠시 후 다시 확인해 주세요.';
    if (enabled) {
      if (!live) {
        buy.textContent='테스트 카드 결제하기';
        document.querySelector('#consent-copy').textContent='을 읽었고 가상 출생 정보의 테스트 처리에 동의합니다.';
      }
      buy.hidden = false;
      buy.disabled = false;
      document.querySelector('#test-guide').hidden = live;
      document.querySelector('#recent-preview').hidden = false;
      const availability=document.querySelector('#availability');
      availability.hidden=live;
      if(!live) availability.textContent='토스 테스트 결제 · 실제 청구 없음';
    }
  }).catch(() => {
    document.querySelector('#availability').textContent = '주문 정보를 불러오지 못했어요. 새로고침해 주세요.';
  });

function updateRecoveryFields(){
  const {email,recoveryConsent}=form.elements;
  const separateEmail=recoveryConsent.checked&&!payapp;
  document.querySelector('#recovery-email-label').hidden=!separateEmail;
  email.disabled=!separateEmail;
  email.required=separateEmail;
  email.value=separateEmail?email.value:'';
  document.querySelector('#recovery-consent-copy').textContent=payapp
    ? '이 이메일로 장부 다시 보기 · 선택'
    :'새 기기에서 다시 볼 수 있도록 복구 이메일을 등록할게요.';
}
form.elements.recoveryConsent.addEventListener('change',updateRecoveryFields);
updateRecoveryFields();

function loadToss() {
  return new Promise((resolve,reject) => {
    if (window.TossPayments) return resolve(window.TossPayments);
    const script = document.createElement('script');
    script.src = 'https://js.tosspayments.com/v2/standard';
    script.onload = () => window.TossPayments ? resolve(window.TossPayments) : reject(Error('결제창을 불러오지 못했습니다.'));
    script.onerror = () => {
      script.remove();
      reject(Error('결제창을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.'));
    };
    document.head.append(script);
  });
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy || ![buy,admin].includes(event.submitter) || event.submitter.disabled) return;
  const snapshot=updateBirthConfirmation();
  if(!snapshot || !birthConfirmed.checked || snapshot!==confirmedBirth){
    msg.textContent='위 출생 정보를 확인한 뒤 확인란에 체크해 주세요.';
    (birthConfirmed.disabled?form.elements.birthDate:birthConfirmed).focus();
    return;
  }
  const customer = event.submitter === buy;
  busy = true;
  buy.disabled = admin.disabled = true;
  next.hidden = true;
  msg.textContent = live?'결제창을 열고 있어요…':'테스트 주문을 준비하고 있습니다…';
  try {
    const data = Object.fromEntries(new FormData(form));
    const birth=JSON.parse(snapshot);
    const order = await post('order',{
      name:birth.name,birthDate:birth.birthDate,birthTime:birth.birthTime,gender:birth.gender,calendarType:birth.calendarType,isLeapMonth:birth.isLeapMonth,
      consent:form.elements.consent.checked,channel:customer?(payapp?'payapp-live':live?'toss-live':'toss-test'):'admin-demo',
      ...(customer&&payapp?{paymentPhone:data.paymentPhone,contractEmail:data.contractEmail,payappProvisionAccepted:form.elements.payappProvisionAccepted.checked}:{}),
      ...(customer&&live?{...(checkoutProduct?{amount:checkoutProduct.amount,productVersion:checkoutProduct.version,relationship:form.elements.relationship.value}:{}),campaignContext:visitCampaign(),checkoutAttempt:payapp?payappAttempt():checkoutAttempt(),policyVersion:approvedPolicyVersion,policyDigest:approvedPolicyDigest,
        withdrawalAcknowledged:form.elements.withdrawalAcknowledged.checked,immediateDelivery:form.elements.immediateDelivery.checked,termsAccepted:form.elements.termsAccepted.checked}:{}),
      ...(customer && form.elements.recoveryConsent.checked ?
        {email:payapp?data.contractEmail:data.email,recoveryConsent:true} : {}),
    });
    if (!customer) {
      saveBirthDraft(null);
      prefill.hidden = true;
      adminOrderId = order.orderId;
      next.hidden = false;
      msg.textContent = '관리자 테스트 주문을 준비했습니다.';
      return;
    }
    saveBirthDraft({...birth,...(checkoutProduct?.version!=='legacy'&&checkoutProduct?{relationship:form.elements.relationship.value}:{})});
    recordConversion('test_order_created');
    forgetCheckout();
    rememberOrder(order.orderId);
    try {const focus=sessionStorage.getItem('dalmyeong-reading-focus');sessionStorage.removeItem('dalmyeong-reading-focus');if(focus&&checkoutProduct?.version==='dalmyeong-2-2027')sessionStorage.setItem('dalmyeong-order-focus',JSON.stringify({orderId:order.orderId,focus}));}catch{}
    if(order.paymentAlreadyApproved){
      location.href='/payment-result.html?restore=1';
      return;
    }
    if(order.provider==='payapp'){
      location.assign(order.checkoutUrl);
      return;
    }
    msg.textContent = (live?'주문 번호: ':'테스트 주문 번호: ')+order.orderId+' · 결제창을 엽니다.';
    try {
      sessionStorage.setItem(checkoutKey,JSON.stringify({orderId:order.orderId,token:order.checkoutToken,paymentMode:order.paymentMode}));
    } catch { /* The server can also use the browser credential set at checkout. */ }
    const TossPayments = await loadToss();
    const payment = TossPayments(order.clientKey).payment({customerKey:TossPayments.ANONYMOUS});
    recordConversion('test_payment_open');
    await payment.requestPayment({
      method:'CARD',amount:{currency:'KRW',value:order.amount},orderId:order.orderId,
      orderName:order.orderName,successUrl:order.successUrl,failUrl:order.failUrl,
    });
  } catch (error) {
    if(error.restartCheckout) (payapp?forgetPayappAttempt:forgetCheckoutAttempt)();
    if(customer&&live&&payapp&&error.paymentRequestUnconfirmed) recordFunnel('payment_request_error');
    const cancelled = ['USER_CANCEL','PAY_PROCESS_CANCELED'].includes(error.code);
    if (customer) recordConversion(cancelled?'test_payment_cancel':'test_payment_failure');
    msg.textContent = payapp && error instanceof TypeError
      ? '연결이 끊겼어요. 연결이 돌아오면 결제 버튼을 다시 눌러 기존 주문을 확인해 주세요.'
      : cancelled ? (live?'결제를 취소했습니다.':'테스트 결제를 취소했습니다.') : error.message;
  } finally {
    busy = false;
    buy.disabled = buy.hidden;
    admin.disabled = adminPanel.hidden;
  }
});

issue.addEventListener('click',async () => {
  issue.disabled = true;
  const code = document.querySelector('#code');
  try {
    const {token} = await post('demo-issue',{orderId:adminOrderId,code:code.value});
    location.href = '/report.html#'+encodeURIComponent(token);
  } catch (error) {
    msg.textContent = error.message;
  } finally {
    code.value = '';
    issue.disabled = false;
  }
});
