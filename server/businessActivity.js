import { trialActivity } from "./trialActivity.js";
import { milestones } from "./business.js";

// Bound concurrent reads and cache only counts for a short refresh window.
const cache=new Map();
export async function activityReport(accounts,db,now){
  const pending=[];
  for(const [uid,entry] of cache) if(entry.until<=now) cache.delete(uid);
  for(const row of accounts){
    const p=row.profile;
    if(p?.subscriptionStatus==="admin") continue;
    const end=p?.trialEnd?.toMillis?.() ?? Date.parse(p?.trialEnd);
    const trial=p?.subscriptionStatus==="trial" && end>now;
    if(!trial && row.created<now-30*86400000) continue;
    if(cache.has(row.uid)) row.records=cache.get(row.uid).count;
    else pending.push({row,priority:trial?end:Infinity});
  }
  pending.sort((a,b)=>a.priority-b.priority);
  const jobs=pending.slice(0,40);
  async function worker(){
    while(jobs.length && Date.now()-now<8000){
      const {row}=jobs.shift();
      try{
        const counts=await trialActivity(db.collection("users").doc(row.uid));
        row.records=counts.reduce((sum,r)=>sum+r.count,0);
        cache.set(row.uid,{count:row.records,until:now+300000});
      }catch{ /* Keep unavailable counts separate from zero. */ }
    }
  }
  await Promise.all([worker(),worker(),worker()]);
  return milestones(accounts,now);
}
