import test from "node:test";
import assert from "node:assert/strict";
import {categoryGroups,initialCatalog,productFields,productLink,updateCatalog} from "../src/lib/essentials.js";
import {essentials} from "../server/essentials.js";

const sample={category:"Production",name:"Test scale",notes:"Easy to clean",source:"Personally tested",url:"https://example.com/scale"};
test("direct product links and affiliate disclosures",()=>{
  for(const url of ["http://example.com","javascript:alert(1)","https://admin@example.com","data:text/plain,hi"])
    assert.throws(()=>productLink(url));
  const tagged={...sample,url:"https://www.amazon.com/dp/EXAMPLE?tag=example"};
  assert.equal(productFields(tagged,initialCatalog()).affiliate,true);
  assert.throws(()=>productFields({...tagged,affiliate:true},initialCatalog(),true));
  assert.equal(productFields({...tagged,affiliate:true},initialCatalog()).affiliate,true);
});

test("catalog management requires current version and confirmation, preserves source and category references",()=>{
  const base=initialCatalog();
  const input={...sample,action:"product",version:0};
  assert.throws(()=>updateCatalog(base,input,"one"));
  const catalog=updateCatalog(base,{...input,confirmed:true},"one");
  assert.equal(base.products.length,6);
  assert.throws(()=>updateCatalog(catalog,input,"two"),/changed/);
  assert.throws(()=>updateCatalog(catalog,{version:1,action:"removeCategory",name:"Production"}),/Move/);
  const renamed=updateCatalog(catalog,{version:1,action:"category",old:"Production",name:"Kitchen"});
  assert.equal(renamed.products[0].category,"Kitchen");
  const edited=updateCatalog(renamed,{...renamed.products[0],version:2,action:"product",confirmed:true,name:"Revised"});
  assert.equal(edited.products[0].name,"Revised");
  assert.equal(updateCatalog(edited,{version:3,action:"remove",id:"one"}).products.length,6);
});

function fixture() {
  const records=new Map();
  let serial=0;
  const ref=path=>({path,doc:(id=String(++serial).padStart(20,"0"))=>ref(path+"/"+id),
    collection:key=>ref(path+"/"+key),get:async()=>({data:()=>records.get(path)}),
    where:()=>({limit:()=>({get:async()=>({docs:[...records].filter(([k,v])=>k.startsWith(path+"/") && v.status==="pending").map(([k,v])=>({id:k.split("/").at(-1),data:()=>v}))})})}),
    id:path.split("/").at(-1)});
  const db={collection:ref,runTransaction:async fn=>{
    const writes=[];
    await fn({get:r=>r.get(),set:(r,d)=>writes.push([r.path,d]),create:(r,d)=>writes.push([r.path,d]),
      update:(r,d)=>writes.push([r.path,{...records.get(r.path),...d}])});
    for(const [k,v] of writes) records.set(k,v);
  }};
  return async (admin,body,preview=true)=>{
    const res={code:200,status(n){this.code=n;return this},json(data){return {code:this.code,...data}}};
    return essentials({method:body?"POST":"GET",body},res,{db,admin,uid:"member",preview});
  };
}

test("submissions remain private, rate limited, isolated and subject to admin review",async()=>{
  const call=fixture();
  for(const action of ["product","category","approve","reject","remove","removeCategory"])
    assert.equal((await call(false,{action})).code,403);
  assert.equal((await call(false,{...sample,action:"submit",affiliate:true})).code,200);
  assert.equal((await call(false,{...sample,action:"submit"})).code,429);
  assert.deepEqual((await call(false)).pending,[]);
  const [pending]=(await call(true)).pending;
  assert.equal(pending.source,"Community");
  assert.equal(pending.affiliate,false);
  assert.equal((await call(true,undefined,false)).pending.length,0);
  const approval={...sample,action:"approve",submissionId:pending.id,version:0};
  assert.equal((await call(true,approval)).code,200);
  assert.equal((await call(true,approval)).code,409);
  const live=await call(false);
  assert.equal(live.catalog.products[0].source,"Community");
  assert.equal(live.catalog.products[0].uid,undefined);
  assert.equal((await call(true)).pending.length,0);
  assert.equal((await call(false,undefined,false)).catalog.products.length,6);
});

test("rejection never publishes a suggestion",async()=>{
  const call=fixture();
  await call(false,{...sample,action:"submit"});
  const [entry]=(await call(true)).pending;
  assert.equal((await call(true,{action:"reject",submissionId:entry.id})).code,200);
  assert.equal((await call(true)).pending.length,0);
  assert.equal((await call(false)).catalog.products.length,6);
});

test("catalog endpoint loads and requires authentication before reading data", async () => {
  const {default:handler}=await import("../api/support.js");
  const res={
    setHeader(){},
    status(code){this.code=code;return this},
    json(body){this.body=body}
  };
  await handler({method:"GET",query:{area:"essentials"},headers:{}},res);
  assert.equal(res.code,401);
  assert.equal(res.body.catalog,undefined);
});

test("guide checklists can be created, edited and cleared independently of notes",()=>{
  const create={...sample,source:"Guide",action:"product",version:0,checklist:[" A ","","B"]};
  const catalog=updateCatalog(initialCatalog(),create,"custom");
  assert.deepEqual(catalog.products[0].checklist,["A","B"]);
  const edit={...create,id:"custom",version:1,checklist:["C"]};
  const changed=updateCatalog(catalog,edit);
  assert.deepEqual(changed.products[0].checklist,["C"]);
  assert.equal(changed.products[0].notes,sample.notes);
  assert.deepEqual(updateCatalog(changed,{...edit,version:2,checklist:[]}).products[0].checklist,[]);
  assert.throws(()=>updateCatalog(catalog,{...edit,checklist:[{}]}));
  assert.equal(productFields(create,catalog,true).checklist,undefined);
});

test("one group per populated category preserves ordering and pending items",()=>{
  const a={...sample,name:"A"},b={...sample,name:"B"},old={category:"Retired"};
  assert.deepEqual(categoryGroups([old,a,b],["Production","Packaging"]),[["Production",[a,b]],["Retired",[old]]]);
  assert.deepEqual(categoryGroups([b],["Production"]),[["Production",[b]]]);
});
test("only admins can set product photo links",()=>{
  const product={...sample,photo:"https://example.com/scale.jpg"};
  assert.equal(productFields(product,initialCatalog()).photo,product.photo);
  assert.equal(productFields(product,initialCatalog(),true).photo,undefined);
  assert.throws(()=>productFields({...product,photo:"javascript:alert(1)"},initialCatalog()));
});

test("Amazon tagging runs on publication, preserves tags and skips unrelated links",()=>{
  const fields=(url,submission=false)=>productFields({...sample,url},initialCatalog(),submission);
  for(const path of ["dp","Scale/dp","gp/product","gp/aw/d"]) {
    const url="https://www.amazon.com/"+path+"/B012345678?th=1#reviews";
    const saved=fields(url);
    assert.equal(saved.url,url.replace("#","&tag=marketvendort-20#"));
    assert.equal(saved.affiliate,true);
    assert.deepEqual(fields(saved.url),saved);
    assert.equal(fields(url,true).url,url);
    assert.equal(fields(url,true).affiliate,false);
  }
  const existing="https://amazon.com/dp/B012345678?tag=other-20&x=%20";
  assert.equal(fields(existing).url,existing);
  for(const url of ["https://a.co/example","https://amzn.to/example","https://www.amazon.com/s?k=table","https://amazon.com.example.org/dp/B012345678","https://amazon.ca/dp/B012345678"]) {
    assert.equal(fields(url).url,url);
    assert.equal(fields(url).affiliate,false);
  }
});

test("community Amazon links acquire the store tag only after approval",async()=>{
  const call=fixture();
  const url="https://www.amazon.com/dp/B012345678";
  assert.equal((await call(false,{...sample,url,action:"submit"})).code,200);
  const [pending]=(await call(true)).pending;
  assert.equal(pending.url,url);
  assert.equal((await call(true,{...pending,action:"approve",submissionId:pending.id,version:0})).code,200);
  const [published]=(await call(false)).catalog.products;
  assert.equal(published.url,url+"?tag=marketvendort-20");
  assert.equal(published.affiliate,true);
});
