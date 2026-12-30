import catalog from "./catalog.mjs";

const id = "G-XZXM7P6566";
const production = () => location.origin === "https://marketvendortoolkit.com";
const key = "mvt_metrics_v1";
export function cookie(name) {
  try { return document.cookie.split(/;\s*/).find(s => s.startsWith(name+"="))?.slice(name.length+1); } catch { return undefined; }
}
export function choice() {
  const value = cookie(key);
  return ["yes","no"].includes(value) ? value : "";
}
function write(name,value,seconds) {
  try { document.cookie = name+"="+value+"; Path=/; SameSite=Lax; Max-Age="+seconds+(location.protocol==="https:"?"; Secure":""); } catch { /* Cookies blocked. */ }
}
let loaded = false;
let lastPage;
export function syncConsent() {
  if (choice() === "yes") return;
  window["ga-disable-"+id] = true;
  lastPage = undefined;
  for (const name of ["_ga","_ga_XZXM7P6566","mvt_pending"]) write(name,"",0);
}
export function choose(value) {
  write(key,value,180*86400);
  // Prior Google-only consent does not cover first-party module statistics.
  write("mvt_module_stats",value==="yes"?"yes":"",value==="yes"?180*86400:0);
  syncConsent();
}
function tag() { window.dataLayer.push(arguments); }
function send(event,params={}) {
  // Analytics must never interrupt authentication or billing.
  try { dispatch(event,params); } catch { /* Browser blocked the tag. */ }
}
function dispatch(event,params) {
  if (!production() || choice() !== "yes") return;
  window["ga-disable-"+id] = false;
  if (!loaded) {
    loaded = true;
    window.dataLayer = window.dataLayer || [];
    const script = document.createElement("script");
    script.async = true;
    script.referrerPolicy = "no-referrer";
    script.src = "https://www.googletagmanager.com/gtag/js?id="+id;
    tag("consent","default",{analytics_storage:"granted",ad_storage:"denied",ad_user_data:"denied",ad_personalization:"denied"});
    // Disable automatic views before Google initializes, including linked destinations.
    tag("set",{send_page_view:false});
    tag("js",new Date());
    tag("config",id,{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,
      cookie_domain:"none",cookie_expires:180*86400,cookie_update:false,
      page_location:location.origin+"/",page_title:"Market Vendor Toolkit",page_referrer:""});
    document.head.append(script);
  }
  tag("event",event,{send_to:id,...params});
}
export function page(path, signedIn) {
  const tool = catalog.find(t => "/welcome"+t.path === path);
  const home = path === "/welcome" || (path === "/" && !signedIn);
  const current = tool || path === "/for-bakers" ? path : home ? "/" : null;
  if (!current || choice() !== "yes") { lastPage = undefined; return; }
  if (current === lastPage) return;
  lastPage = current;
  const fields = {page_location:location.origin+current,page_title:tool?.title || "Market Vendor Toolkit"};
  if (document.referrer) {
    try {
      const url = new URL(document.referrer);
      if (url.protocol==="https:" && url.origin!==location.origin && !url.host.endsWith(".stripe.com")) fields.page_referrer=url.origin+"/";
    } catch {}
  }
  send("page_view",fields);
  if (tool) send("module_interest",{...fields,module_name:tool.key});
}
export function trialStarted() { send("sign_up",{account_type:"trial"}); }
export function rememberCheckout(token) {
  if (production() && choice()==="yes" && /^[a-f0-9-]{36}$/.test(token)) write("mvt_pending",token,3600);
}
export function paid(profile) {
  if (!production() || choice()!=="yes" || !cookie("mvt_pending") ||
      profile?.paidConfirmation !== cookie("mvt_pending") || profile.subscriptionStatus!=="active" ||
      !["basic","growth","pro"].includes(profile.subscriptionPlan)) return false;
  write("mvt_pending","",0);
  send("paid_subscription",{plan:profile.subscriptionPlan});
  return true;
}
