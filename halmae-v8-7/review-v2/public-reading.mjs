export const examples=[];
export async function createReading(input){
 const response=await fetch('/.netlify/functions/premium-preview',{
  method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(input),
 });
 if(!response.ok)throw Error('지금 장부를 펼치지 못했어요. 입력을 확인하고 다시 눌러 주세요.');
 return response.json();
}
