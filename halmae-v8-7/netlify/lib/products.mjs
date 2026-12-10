export const PREMIUM_VERSION='dalmyeong-2-2027';
export const PREMIUM_POLICY='dalmyeong-2-2027-v1';

export const legacyProduct=Object.freeze({version:'legacy',amount:24900,chapters:26,name:'달명의 운명장부',days:365,
 description:'달명의 운명장부 · 개인 맞춤 심층 운세 14편과 2027년 월별 운세 12편'});

export const premiumProduct=Object.freeze({version:PREMIUM_VERSION,amount:18900,chapters:20,name:'달명의 프리미엄 운명장부',days:365,
 description:'달명의 프리미엄 운명장부 · 개인 맞춤 해석 8장과 2027년 월별 운세 12장'});

export function productForOrder(order){
 if(order?.productVersion===PREMIUM_VERSION) return order.amount===premiumProduct.amount?premiumProduct:null;
 if(order?.productVersion!==undefined && order.productVersion!==legacyProduct.version) return null;
 if(![legacyProduct.amount,29900,39900].includes(order?.amount)) return null;
 return order.amount===legacyProduct.amount?legacyProduct:{...legacyProduct,amount:order.amount,name:'할매의 깊은 장부'};
}

export function checkoutProduct(config,env=process.env){
 return env.DALMYEONG_PRODUCT_VERSION===PREMIUM_VERSION && config?.mode==='live' &&
  config.provider==='payapp' && !config.pilot && config.policyVersion===PREMIUM_POLICY && config.policy
  ?premiumProduct:legacyProduct;
}
