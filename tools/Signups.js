// Scriptable • Medium widget. Run once in the app for setup.
// Only use HTTPS origins you control. Never enter a Firebase private key.
const apps = ["Market Vendor Toolkit", "DossierHub"]
const prefix = "owner.signups.v1."
const read = k => Keychain.contains(prefix+k) ? Keychain.get(prefix+k) : ""
const write = (k,v) => Keychain.set(prefix+k,v)
const configured = i => read("url"+i) && read("key"+i)
async function setup(i) {
  const a = new Alert()
  a.title = apps[i]
  a.message = "Enter your own Vercel site address and its OWNER_WIDGET_KEY. Leave the key blank to generate one on this phone."
  a.addTextField("https://…vercel.app", read("url"+i))
  a.addSecureTextField("Widget key (optional)")
  a.addAction("Save")
  a.addCancelAction("Skip")
  if (await a.presentAlert() < 0) return
  const url = a.textFieldValue(0).trim().replace(/\/$/,"")
  const supplied = a.textFieldValue(1).trim()
  const key = supplied || (UUID.string()+UUID.string()).replace(/-/g,"")
  if (!/^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(url) || !/^[A-Za-z0-9_-]{43,128}$/.test(key))
    throw Error("Use a Vercel origin without a path and a 43–128 character widget key.")
  if (key === read("key"+(1-i))) throw Error("Use a different key for each project.")
  write("url"+i,url)
  write("key"+i,key)
  write("cache"+i,"")
  if (!supplied) {
    const note = new Alert()
    note.title = apps[i]
    note.message = "Copy this generated key into OWNER_WIDGET_KEY for this project's preview branch in Vercel. Redeploy that preview. Keep the key private."
    note.addAction("Copy key")
    await note.presentAlert()
    Pasteboard.copyString(key)
  }
}
let demo = false
// A tap opens the current counts directly. Opening Scriptable normally still shows setup.
const manual = config.runsInApp && args.queryParameters.refresh === "1"
if (config.runsInApp && !manual) {
  const menu = new Alert()
  menu.title = "Signup overview"
  ;["Refresh", ...apps.map(n=>"Configure "+n), "Preview sample data"].forEach(t=>menu.addAction(t))
  const choice = await menu.presentSheet()
  if (choice === 1 || choice === 2) await setup(choice-1)
  demo = choice === 3
}
async function load(i) {
  if (demo) return {total:[127,42][i],today:[3,1][i],latest:Date.now()-[14,75][i]*60000,asOf:Date.now()}
  if (!configured(i)) return {error:"Set up"}
  try {
    const req = new Request(read("url"+i)+"/api/owner-signups")
    req.headers = {Authorization:"Bearer "+read("key"+i)}
    req.onRedirect = () => null
    req.timeoutInterval = 8
    const data = await req.loadJSON()
    if (req.response.statusCode !== 200 || !Number.isInteger(data.total) || !Number.isInteger(data.today) ||
      !Number.isFinite(data.asOf) || !(data.latest === null || Number.isFinite(data.latest))) throw Error()
    write("cache"+i,JSON.stringify(data))
    return data
  } catch {
    const cached = read("cache"+i)
    return cached ? {...JSON.parse(cached),stale:true} : {error:"Check setup"}
  }
}
const rows = await Promise.all([load(0),load(1)])
const w = new ListWidget()
w.backgroundColor = new Color("102420")
w.setPadding(5,16,8,16)
const white="F3FAF6", muted="ABC4BD", mint="87E9B8", gold="FFCA80"
function label(parent,str,size,color,bold=false) {
  const t=parent.addText(String(str))
  t.font=bold?Font.boldSystemFont(size):Font.mediumSystemFont(size)
  t.textColor=new Color(color)
  t.lineLimit=1
  t.minimumScaleFactor=0.72
  return t
}
function age(ms) {
  const m=Math.max(0,Math.floor((Date.now()-ms)/60000))
  return m<1?"just now":m<60?m+"m ago":m<1440?Math.floor(m/60)+"h ago":Math.floor(m/1440)+"d ago"
}
const header=w.addStack()
header.centerAlignContent()
label(header,demo?"SAMPLE DATA":"SIGNUPS",12,mint,true)
if (config.runsInWidget) {
  header.addSpacer()
  const refresh = header.addStack()
  refresh.setPadding(7,18,7,18)
  refresh.backgroundColor = new Color("204139")
  refresh.cornerRadius = 16
  refresh.url = "scriptable:///run?scriptName="+encodeURIComponent(Script.name())+"&refresh=1"
  const icon = refresh.addImage(SFSymbol.named("arrow.clockwise").image)
  icon.imageSize = new Size(18,18)
  icon.tintColor = new Color(mint)
}
header.addSpacer()
label(header,"TODAY · ET",11,muted,true)
for (let i=0;i<2;i++) {
  w.addSpacer()
  const r=rows[i], line=w.addStack()
  line.centerAlignContent()
  const left=line.addStack()
  left.layoutVertically()
  label(left,apps[i],15,white,true)
  left.addSpacer(2)
  label(left,r.error || (r.total+" accounts"+(r.latest?"  ·  Last "+age(r.latest):"")+(r.stale?"  ·  Cached":"")),11,r.stale||r.error?gold:muted)
  line.addSpacer(8)
  line.addSpacer()
  label(line,r.error||r.stale?"—":"+"+r.today,25,r.today&&!r.stale?mint:muted,true)
}
w.addSpacer()
const footer=rows.some(r=>r.error||r.stale)?"Open Scriptable to check connection":"Updated "+new Date(Math.min(...rows.map(r=>r.asOf))).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"})
label(w,demo?"Example only":footer,10,muted)
w.refreshAfterDate = new Date(Date.now()+15*60000)
Script.setWidget(w)
if(config.runsInApp) await w.presentMedium()
Script.complete()
