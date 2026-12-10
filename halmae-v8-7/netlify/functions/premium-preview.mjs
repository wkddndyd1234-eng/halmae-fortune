import {createReading} from '../../review-v2/manuscript.mjs';
import {normalizeBirth} from '../lib/saju.mjs';
import {json,parse} from '../lib/shared.mjs';
import {paymentConfig} from '../lib/payment-config.mjs';
import {checkoutProduct,PREMIUM_VERSION} from '../lib/products.mjs';

export default async req=>{
 if(req.method!=='POST') return json({error:'Method not allowed'},405);
 const config=paymentConfig(req);
 if(!config?.salesEnabled || checkoutProduct(config).version!==PREMIUM_VERSION) return json({error:'준비 중입니다.'},404);
 const input=await parse(req);
 try{
  const name=typeof input?.name==='string'?input.name.trim():'';
  const birth=normalizeBirth(input);
  if(!name || name.length>20 || !['male','female'].includes(birth.gender)) throw Error('Invalid reading inputs');
  const reading=createReading({...birth,name,relationship:['single','partnered','married','other'].includes(input.relationship)?input.relationship:'unspecified'});
  return json({...reading,chapters:reading.chapters.map(({title,glimpse})=>({title,glimpse}))});
 }catch{
  return json({error:'입력한 이름과 출생 정보를 확인해 주세요.'},400);
 }
};
