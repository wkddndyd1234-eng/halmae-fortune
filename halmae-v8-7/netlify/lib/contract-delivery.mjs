import {merchantIdentity} from './commerce-contract.mjs';
const endpoint='https://api.resend.com/emails';
const koreanTime=new Intl.DateTimeFormat('ko-KR',{dateStyle:'long',timeStyle:'long',timeZone:'Asia/Seoul'});
const formatKoreanTime=value=>koreanTime.format(new Date(value))+' (한국 시간)';

export async function sendContractCopy({key,from,to,document},transport){
 if(!document?.orderId||!document.policyOriginals||!to) throw Error('Contract delivery data incomplete');
 const text=[
  '할매의 운명방 계약서면',
  '주문번호 '+document.orderId,
  document.product,
  document.amount.toLocaleString('ko-KR')+'원 · 승인 '+formatKoreanTime(document.approvedAt),
  '열람 만료 '+formatKoreanTime(document.purchaseExpiresAt),
  Object.values(document.seller).join(' · '),
  document.delivery,document.withdrawal,
  '구매 당시 약관·개인정보처리방침·환불 기준',
  ...['terms','privacy','refund'].map(name=>document.policyOriginals[name].text),
  '결제한 브라우저에서 장부와 계약서면 다시 보기\nhttps://halmae.jector.kr/payment-result.html',
  '복구 이메일을 등록했다면 주문번호와 등록한 이메일로 다른 기기에서도 장부를 열 수 있어요.\nhttps://halmae.jector.kr/recovery.html',
 ].join('\n\n');
 for(let attempt=1;attempt<=2;attempt++){
  try {
   const response=await transport(endpoint,{
    method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json',
     'Idempotency-Key':'contract/'+document.orderId},
    redirect:'error',signal:AbortSignal.timeout(4000),
    body:JSON.stringify({from:'할매의 운명방 <'+from+'>',reply_to:merchantIdentity.email,to:[to],subject:'할매의 운명방 구매 계약서면',text}),
   });
   if(response.ok) return {state:'accepted',attempt};
   if(response.status<500) return {state:'customer-support',attempt};
  }catch { /* An identical idempotency key prevents duplicate delivery on retry. */ }
 }
 return {state:'customer-support',attempt:2};
}
