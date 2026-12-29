import {amazonListings} from "./amazonListings.js";
import {initialCatalog,check,productFields,updateCatalog} from "../src/lib/essentials.js";

export async function essentials(req,res,{db,admin,uid,preview}) {
  const root=db.collection(preview?"previewEssentials":"vendorEssentials").doc("catalog");
  const queue=root.collection("submissions");
  try {
    if(req.method==="GET") {
      const [catalog,pending]=await Promise.all([
        root.get(),admin?queue.where("status","==","pending").limit(100).get():null
      ]);
      const saved=catalog.data() || initialCatalog();
      const listings=await amazonListings(saved.products);
      return res.json({admin,preview,catalog:saved,listings,
        pending:pending?.docs.map(d=>({id:d.id,...d.data().product})) || []});
    }
    check(req.method==="POST","Unsupported method.",405);
    const input=req.body || {};
    const {action}=input;
    check(admin || action==="submit","Admin access required.",403);
    const reviewing=action==="approve" || action==="reject";
    if(reviewing) check(/^[a-zA-Z0-9]{20}$/.test(input.submissionId),"Invalid submission.");
    const ref=reviewing?queue.doc(input.submissionId):queue.doc();
    await db.runTransaction(async tx=>{
      const current=(await tx.get(root)).data() || initialCatalog();
      if(action==="submit") {
        const product=productFields(input,current,true);
        const rate=root.collection("limits").doc(uid);
        const now=Date.now();
        const last=(await tx.get(rate)).data()?.last || 0;
        check(now-last>=30000,"Wait 30 seconds between suggestions.",429);
        tx.set(rate,{last:now});
        tx.create(ref,{product,uid,status:"pending",createdAt:now});
        return;
      }
      const submission=reviewing?(await tx.get(ref)).data():null;
      if(reviewing) {
        check(submission?.status==="pending","Already reviewed. Refresh the queue.",409);
        tx.update(ref,{status:action==="approve"?"approved":"rejected",reviewedBy:uid,reviewedAt:Date.now()});
      }
      if(action!=="reject") tx.set(root,updateCatalog(current,input,ref.id,submission));
    });
    return res.json({ok:true});
  } catch(error) {
    if([400,403,405,409,429].includes(error.status)) return res.status(error.status).json({error:error.message});
    throw error;
  }
}
