export class TesterError extends Error {
  constructor(status,message) { super(message); this.status=status; }
}

export function testerRow(user,profile) {
  return {
    uid:user.uid,email:user.email || user.uid,status:profile.subscriptionStatus==="trial" &&
      (profile.trialEnd?.toMillis?.() ?? Date.parse(profile.trialEnd))<=Date.now()
      ? "expired" : profile.subscriptionStatus,
    plan:profile.subscriptionPlan || null,
    billing:Boolean(profile.stripeSubscriptionId || profile.subscriptionStatus==="active"),
    grant:profile.testerGrant || null
  };
}

export async function manageTester({auth,db,actor,body}) {
  const {action,email,uid,confirmBilling,grantId}=body || {};
  if(!["lookup","grant","revoke"].includes(action) || typeof email!=="string" ||
    email.length>320 || !/^[^\s@]+@[^\s@]+$/.test(email))
    throw new TesterError(400,"Enter the email used to sign in.");
  const profile=id=>db.doc("users/"+id+"/account/profile");
  // Authorize before looking up an identity, then recheck inside the write.
  const authorize=snap=>{
    if(snap.data()?.subscriptionStatus!=="admin") throw new TesterError(403,"Administrator access required.");
  };
  authorize(await profile(actor.uid).get());
  const user=await auth.getUserByEmail(email).catch(error=>{
    if(["auth/user-not-found","auth/invalid-email"].includes(error.code))
      throw new TesterError(404,"No account found. Ask them to sign up first.");
    throw error;
  });
  if(user.uid===actor.uid || user.uid.includes("/") || (action!=="lookup" && user.uid!==uid))
    throw new TesterError(409,"Check the selected account and search again.");
  const target=profile(user.uid);
  return db.runTransaction(async tx=>{
    authorize(await tx.get(profile(actor.uid)));
    const p=(await tx.get(target)).data();
    if(!p) throw new TesterError(404,"Ask this user to finish signing in first.");
    if(p.subscriptionStatus==="admin") throw new TesterError(409,"Administrators already have full access.");
    const row=testerRow(user,p);
    if(action==="lookup") return row;
    if(action==="grant" ? row.grant || user.disabled : !row.grant || grantId!==row.grant.id)
      throw new TesterError(409,"Account changed or unavailable. Search again.");
    if(action==="grant" && row.billing && confirmBilling!==true)
      throw new TesterError(409,"Review the existing subscription before granting access.");
    const event=db.collection("testerEvents").doc();
    const grant={id:event.id,at:Date.now(),by:actor.uid};
    tx.create(event,{...grant,actorEmail:actor.email,target:user.uid,action,previous:row.grant?.id || null});
    const testerGrant=action==="grant"?grant:null;
    tx.update(target,{testerGrant});
    return {...row,grant:testerGrant};
  });
}
