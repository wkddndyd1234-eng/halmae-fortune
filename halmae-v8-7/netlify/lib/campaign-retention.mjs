const dayMs=86400000;
const stageNames=['home_view','reading_start','reading_complete','preview_view','purchase_click','checkout_view'];
const datedKey=/^stage-v2\/(\d{4}-\d{2}-\d{2})\/(\w+)\/[a-z0-9_-]+\/[a-z0-9_-]+\/[a-z0-9_-]+\/([a-f0-9]{64})\/[a-f0-9]{64}$/;
const oldKey=/^stage\/\w+\/[a-z0-9_-]+\/[a-z0-9_-]+\/[a-z0-9_-]+\/[a-f0-9]{64}$/;
const orderKey=/^order\/[a-f0-9]{64}$/;

export async function pruneCampaignRecords(store,now=Date.now()){
 const cutoff=new Date(now-90*dayMs+9*3600000).toISOString().slice(0,10);
 const days=new Map();
 for await(const {blobs} of store.list({prefix:'stage-v2/',paginate:true})){
  for(const {key} of blobs){
   const match=datedKey.exec(key);
   if(!match || match[1]>cutoff || !stageNames.includes(match[2])) continue;
   const [,date,stage,session]=match;
   if(!days.has(date)) days.set(date,[]);
   days.get(date).push({key,stage,session});
  }
 }
 let deleted=0;
 const limit=500;
 async function remove(key){
  await store.delete(key);
  deleted++;
 }
 for(const [date,events] of days){
  const key='aggregate/day/'+date;
  if(!await store.get(key,{type:'json'})){
   const statistics={};
   for(const stage of stageNames){
    const hits=events.filter(event=>event.stage===stage);
    const sessions=new Set(hits.map(event=>event.session)).size;
    if(sessions>=5) statistics[stage]={events:hits.length,sessions};
   }
   // An empty archive is also a checkpoint. Retries never overwrite a completed day.
   await store.setJSON(key,{statistics},{onlyIfNew:true});
  }
  const batch=events.slice(0,limit-deleted);
  for(let i=0;i<batch.length;i+=12) await Promise.all(batch.slice(i,i+12).map(event=>remove(event.key)));
  if(batch.length<events.length) return {deleted,more:true};
 }
 for(const [prefix,pattern] of [['stage/',oldKey],['order/',orderKey]]){
  for await(const {blobs} of store.list({prefix,paginate:true})){
   for(const {key} of blobs){
    if(!pattern.test(key)) continue;
    if(prefix==='order/'){
     const link=await store.get(key,{type:'json'});
     if(Number.isFinite(link?.createdAt) && link.createdAt>now-90*dayMs) continue;
    }
    if(deleted>=limit) return {deleted,more:true};
    await remove(key);
   }
  }
 }
 return {deleted,more:false};
}
