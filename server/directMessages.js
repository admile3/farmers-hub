// Keep preview outreach out of the shared production support queue.
export async function startConversation({actor,auth,db,body,preview,stamp}) {
  const {uid,email,subject,description}=body;
  const valid=(v,max)=>typeof v==="string" && v.trim() && v.length<=max;
  if(!valid(uid,128) || uid.includes("/") || uid===actor.uid || !valid(email,320) ||
     !valid(subject,120) || !valid(description,4000)) return 400;
  const profile=id=>db.doc("users/"+id+"/account/profile");
  if((await profile(actor.uid).get()).data()?.subscriptionStatus!=="admin") return 403;
  const user=await auth.getUser(uid).catch(e=>{
    if(e.code==="auth/user-not-found") return null;
    throw e;
  });
  if(!user || user.disabled || user.email!==email) return 409;
  const tickets=db.collection(preview?"previewDirectMessages":"supportRequests");
  const ticket=tickets.doc();
  const rate=db.collection(preview?"previewDirectRate":"directRate").doc(actor.uid);
  return db.runTransaction(async tx=>{
    if((await tx.get(profile(actor.uid))).data()?.subscriptionStatus!=="admin") return 403;
    const recipient=(await tx.get(profile(uid))).data();
    if(!recipient || recipient.subscriptionStatus==="admin") return 409;
    const last=(await tx.get(rate)).data()?.sentAt;
    if(last && Date.now()-last.toMillis()<5000) return 429;
    tx.set(rate,{sentAt:stamp()});
    tx.create(ticket,{uid,email,topic:"Direct message",subject:subject.trim(),
      description:description.trim(),createdAt:stamp(),startedBy:actor.uid,
      bySupport:true,status:"Awaiting reply",version:1});
    return {id:(preview?"preview-":"")+ticket.id};
  });
}
