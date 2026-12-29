// Keep persisted ticket values stable for existing conversations and older clients.
export const states=["Submitted","In progress","Awaiting reply","Resolved"];

export function statusLabel(status,mine=false) {
  if(status==="Submitted") return mine?"Waiting on support":"Needs your reply";
  if(status==="Awaiting reply") return mine?"Needs your reply":"Waiting on user";
  return status;
}

export function statusTone(status,mine=false) {
  if(status==="Resolved") return "resolved";
  if(status==="In progress") return "progress";
  return status===(mine?"Awaiting reply":"Submitted")?"action":"waiting";
}

export function inboxOrder(a,b) {
  const rank=item=>["action","progress","waiting","resolved"].indexOf(statusTone(item.status,item.mine));
  return rank(a)-rank(b) || Number(b.unread)-Number(a.unread) || b.time-a.time;
}

export function supportTotals(statuses) {
  const counts={unanswered:0,inProgress:0,waiting:0,resolved:0};
  for(const status of statuses) {
    if(status==="Resolved") counts.resolved++;
    else if(status==="In progress") counts.inProgress++;
    else if(status==="Awaiting reply") counts.waiting++;
    else counts.unanswered++;
  }
  return {...counts,support:statuses.length-counts.resolved};
}
