import {post,recentOrder,rememberReport} from '/purchase.js';

const form = document.querySelector('#recovery');
const exchange = document.querySelector('#exchange');
const status = document.querySelector('#status');
const fragment = location.hash.slice(1);
const enrollment = fragment.startsWith('enroll:');
const token = enrollment ? fragment.slice(7) : fragment;
form.elements.orderId.value=recentOrder()??'';
history.replaceState(null,'',location.pathname);
window.addEventListener('hashchange',()=>{
  if (location.hash) location.reload();
});

try {
  const response = await fetch('/.netlify/functions/recovery',{cache:'no-store'});
  const {enabled,paymentMode} = response.ok ? await response.json() : {};
  if (enabled) {
    if(paymentMode==='live') document.querySelector('h1').textContent='장부 복구';
    form.hidden = Boolean(token);
    exchange.hidden = !token;
    if(enrollment) exchange.textContent='복구 이메일 등록하고 장부 열기';
    status.textContent = enrollment ? '메일 주소를 확인했어요. 아래 버튼을 눌러 복구 이메일 등록을 완료해 주세요.' : token ? '결제 상태를 확인한 후 장부를 열 수 있습니다.' :
      '구매 때 이메일 복구에 동의한 주문은 승인 시각부터 365일 동안 다른 기기에서도 복구할 수 있어요. 동의하지 않았다면 결제한 브라우저의 열람 정보가 남아 있을 때 다시 볼 수 있어요.';
  } else {
    status.textContent = '현재 이메일 복구를 이용할 수 없어요. 구매한 장부 다시 보기 또는 고객센터를 이용해 주세요.';
  }
} catch {
  status.textContent = '이메일 복구 가능 여부를 확인하지 못했습니다.';
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  event.submitter.disabled = true;
  try {
    await post('recovery',{action:'request',...Object.fromEntries(new FormData(form))});
    status.textContent = '입력이 일치하고 발송 제한 내라면 복구 메일이 도착합니다. 링크는 최대 15분 동안 한 번만 사용할 수 있습니다.';
    form.reset();
  } catch (error) {
    status.textContent = error.message;
  } finally {
    event.submitter.disabled = false;
  }
});

exchange.addEventListener('click',async ()=>{
  exchange.disabled = true;
  try {
    const result = await post('recovery',{action:enrollment?'enrollment-confirm':'exchange',token});
    rememberReport(result);
    location.replace('/report.html#'+encodeURIComponent(result.token));
  } catch(error) {
    status.textContent = error.message;
    exchange.disabled = false;
  }
});
