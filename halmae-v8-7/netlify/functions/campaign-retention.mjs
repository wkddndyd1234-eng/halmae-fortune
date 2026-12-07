import {campaignStore} from '../lib/campaigns.mjs';
import {pruneCampaignRecords} from '../lib/campaign-retention.mjs';

export const config={schedule:'@hourly'};

export default async ()=>{
 if(process.env.PAYMENT_RUNTIME_TIER!=='production' || process.env.SITE_ID!==process.env.PAYMENT_LIVE_SITE_ID ||
    !process.env.PAYMENT_LIVE_SITE_ID || process.env.CAMPAIGN_RETENTION_ENABLED!=='true') return;
 try{
  const {deleted,more}=await pruneCampaignRecords(campaignStore());
  if(deleted||more) console.info('campaign_retention',JSON.stringify({deleted,more}));
 }catch{
  console.warn('campaign_retention_retry_needed');
  return new Response(null,{status:503});
 }
};
