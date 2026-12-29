import test from "node:test";
import assert from "node:assert/strict";
import {amazonListings} from "../server/amazonListings.js";

const env={AMAZON_CREATORS_ENABLED:"true",AMAZON_CREATORS_ID:"test",AMAZON_CREATORS_SECRET:"private"};
const product={id:"one",affiliate:true,url:"https://www.amazon.com/dp/B012345678?tag=marketvendort-20"};
test("no credentials, foreign tags or short URLs never trigger a lookup",async()=>{
  let calls=0;
  const send=()=>{calls++};
  assert.deepEqual(await amazonListings([product],{},send),{});
  await amazonListings([{...product,url:"https://a.co/x"},{...product,url:product.url+"x"},{...product,affiliate:false}],env,send);
  assert.equal(calls,0);
});
test("lookup deduplicates items, limits fields, and caches partial results",async()=>{
  const calls=[];
  const photo="https://m.media-amazon.com/images/I/sample.jpg";
  const send=async(url,options)=>{
    calls.push({url,options});
    return Response.json(calls.length===1?{access_token:"example"}:{itemsResult:{items:[
      {asin:"B012345678",images:{primary:{large:{url:photo}}},customerReviews:{starRating:{value:"4.7"}},
       offersV2:{listings:[{isBuyBoxWinner:true,price:{money:{amount:19.95,currency:"USD"}}}]}},
      {asin:"B012345679",images:{primary:{large:{url:"https://bad.example/image"}}},customerReviews:{starRating:{value:9}}}
    ]}});
  };
  const products=[product,{...product,id:"two"},{...product,id:"three",url:product.url.replace("78?","79?")}];
  const result=await amazonListings(products,env,send);
  assert.equal(calls.length,2);
  assert.deepEqual(JSON.parse(calls[1].options.body).itemIds,["B012345678","B012345679"]);
  assert.equal(calls[1].options.headers.Authorization,"Bearer example");
  assert.deepEqual(result.one,{asOf:result.one.asOf,photo,rating:4.7,price:19.95});
  assert.deepEqual(result.two,result.one);
  assert.deepEqual(Object.keys(result.three),["asOf"]);
  assert.deepEqual(await amazonListings(products,env,send),result);
  assert.equal(calls.length,2);
});
test("authorization failure leaves the catalog usable",async()=>{
  const isolated=await import("../server/amazonListings.js?denied");
  let calls=0;
  const result=await isolated.amazonListings([product],env,async()=>{calls++;return new Response("",{status:403})});
  assert.equal(calls,1);
  assert.deepEqual(result,{});
});
