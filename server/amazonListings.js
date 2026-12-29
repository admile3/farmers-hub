import {amazonAsin,storeTag} from "../src/lib/essentials.js";

// US Creators API v3.1. Only query published products with our tracking ID.
const cache=new Map();
let nextRequest=0;

function listing(item) {
  const photo=item.images?.primary?.large?.url;
  const rating=Number(item.customerReviews?.starRating?.value);
  const money=item.offersV2?.listings?.find(o=>o.isBuyBoxWinner===true)?.price?.money;
  const result={asOf:Date.now()};
  if(typeof photo==="string" && /^https:\/\/(?:m\.media-amazon\.com|images-na\.ssl-images-amazon\.com)\//i.test(photo)) result.photo=photo;
  if(rating>0 && rating<=5) result.rating=rating;
  if(money?.currency==="USD" && Number.isFinite(money.amount) && money.amount>0) result.price=money.amount;
  return result;
}

async function load(ids,env,send) {
  const signal=AbortSignal.timeout(3000);
  const options={method:"POST",redirect:"error",signal};
  const auth=await send("https://api.amazon.com/auth/o2/token",{
    ...options,headers:{"Content-Type":"application/json"},
    body:JSON.stringify({grant_type:"client_credentials",scope:"creatorsapi::default",
      client_id:env.AMAZON_CREATORS_ID,client_secret:env.AMAZON_CREATORS_SECRET})
  });
  const token=auth.ok && (await auth.json()).access_token;
  if(!token) throw new Error("Amazon authorization unavailable");
  const response=await send("https://creatorsapi.amazon/catalog/v1/getItems",{
    ...options,headers:{"Content-Type":"application/json","x-marketplace":"www.amazon.com",Authorization:"Bearer "+token},
    body:JSON.stringify({partnerTag:storeTag,itemIds:ids,resources:[
      "images.primary.large","customerReviews.starRating","offersV2.listings.price","offersV2.listings.isBuyBoxWinner"
    ]})
  });
  if(!response.ok) throw new Error("Amazon product lookup unavailable");
  const items=(await response.json()).itemsResult?.items;
  if(!Array.isArray(items)) throw new Error("No Amazon results");
  return items;
}

export async function amazonListings(products,env=process.env,send=fetch) {
  if(env.AMAZON_CREATORS_ENABLED!=="true" || !env.AMAZON_CREATORS_ID || !env.AMAZON_CREATORS_SECRET) return {};
  try {
    const ids=new Map();
    for(const product of products) {
      if(!product.affiliate || !product.url) continue;
      const link=new URL(product.url);
      const asin=amazonAsin(link);
      if(asin && link.searchParams.getAll("tag").join(",")===storeTag) ids.set(product.id,asin);
    }
    const now=Date.now();
    for(const [key,entry] of cache) if(entry.expires<=now) cache.delete(key);
    // Fill one batch per catalog read to limit latency and request volume.
    const missing=[...new Set(ids.values())].filter(id=>!cache.has(id)).slice(0,10);
    if(missing.length && now>=nextRequest) {
      nextRequest=now+1100;
      try {
        const items=await load(missing,env,send);
        for(const id of missing) {
          const item=items.find(i=>i.asin===id);
          cache.set(id,{expires:now+(item?900000:60000),data:item?listing(item):null});
        }
      } catch {
        nextRequest=Date.now()+60000;
        console.warn("Amazon listing lookup unavailable. Check API access and configuration.");
      }
    }
    return Object.fromEntries([...ids].map(([id,asin])=>[id,cache.get(asin)?.data]).filter(([,data])=>data));
  } catch {return {}}
}
