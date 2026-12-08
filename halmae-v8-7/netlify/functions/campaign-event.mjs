import {campaignCollectionActive, campaignContext, campaignEnabled, campaignStore, recordStage} from '../lib/campaigns.mjs';
import {json} from '../lib/shared.mjs';

export const config={path:'/.netlify/functions/campaign-event',rateLimit:{windowLimit:60,windowSize:60,aggregateBy:['ip','domain']}};

export default async req=>{
 if(req.method!=='POST') return json({},405);
 const origin=new URL(req.url).origin;
 if(!campaignEnabled(req) || req.headers.get('origin')!==origin ||
    req.headers.get('sec-fetch-site')!=='same-origin' ||
    !req.headers.get('content-type')?.startsWith('application/json') ||
    /bot|crawler|spider|headless/i.test(req.headers.get('user-agent')??'')) return json({},403);
 try{
  const store=campaignStore();
  if(!await campaignCollectionActive(store)) return new Response(null,{status:204});
  const reader=req.body?.getReader();
  if(!reader) return json({},400);
  const decoder=new TextDecoder();
  let bytes=0,body='';
  while(true){
   const {value,done}=await reader.read();
   if(done) break;
   bytes+=value.byteLength;
   if(bytes>1024){await reader.cancel();return json({},413);}
   body+=decoder.decode(value,{stream:true});
  }
  let input;
  try{input=JSON.parse(body+decoder.decode());}
  catch{return json({},400);}
  const context=campaignContext(input?.context);
  if(!context || !await recordStage(store,context,input.stage,input.event)) return json({},400);
  return json({ok:true});
 }catch{return json({},503);}
};
