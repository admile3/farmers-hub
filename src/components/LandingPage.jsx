import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigationType } from "react-router-dom";
import { Sprout, ChevronDown, Menu, X } from "lucide-react";
import { crafts, selling, directory } from "./audiences.mjs";
import catalog from "../catalog.mjs";
import "./landing.css";

const sizes = { bake:[1128, 674], grow:[1288, 358], preserve:[1948, 874], flower:[1906, 582], herd:[1288, 500], make:[1152, 510], blend:[1948, 290] };
const phoneCaptures = {
  bake:[644, 960], grow:[708, 358], preserve:[708, 886], flower:[708, 924], herd:[708, 500], make:[652, 510], blend:[708, 290],
  oven:[465,598], mix:[465,322], jam:[555,222], sugar:[555,501],
  plan:[510,375], pull:[540,434], review:[555,635], steps:[465,1668],
  finish:[537,475], stock:[513,458], stand:[555,641], porch:[555,641], market:[555,641],
};

const positions = new Map();
function usePublicScroll() {
  const { key, hash, state } = useLocation();
  const action = useNavigationType();
  useLayoutEffect(() => {
    const target = document.getElementById(hash.slice(1));
    if (action === "POP" && positions.has(key)) {
      const {top,section,offset} = positions.get(key);
      // Leaving ends the practice session, so the story may now start higher up.
      const anchor = section && document.getElementById(section);
      window.scrollTo({top:anchor ? window.scrollY + anchor.getBoundingClientRect().top - offset : top,behavior:"instant"});
    } else if (!(action === "REPLACE" && state?.story)) {
      if (target) {
        target.focus({preventScroll:true});
        target.scrollIntoView({behavior:"instant"});
      } else window.scrollTo({top:0,behavior:"instant"});
    }
    // Unmounting a long story can clamp scrollY to the next page’s height.
    // Remember the position while the original page still owns the viewport.
    if (positions.size > 100) positions.clear();
    const remember = event => {
      const section = event?.target.closest?.(".lp>section[id]");
      positions.set(key, {top:window.scrollY, section:section?.id, offset:section?.getBoundingClientRect().top});
    };
    remember();
    window.addEventListener("scroll", remember, {passive:true});
    document.addEventListener("click", remember, true);
    return () => {
      window.removeEventListener("scroll", remember);
      document.removeEventListener("click", remember, true);
    };
  }, [action, key, hash, state]);
}

export function Preview({ id, children }) {
  const { pathname } = useLocation();
  const tool = catalog.find(t => t.key === id);
  return <Link state={{fromBaker:pathname==="/for-bakers"}} to={"/welcome" + tool.path}>{children || tool.title}</Link>;
}

function Header({ account, start }) {
  const {state} = useLocation();
  const [open,setOpen] = useState(false);
  const toggle = useRef(null);
  const nav = useRef(null);
  useEffect(() => {
    const close = event => { if (!nav.current.contains(event.target)) setOpen(false); };
    document.addEventListener("pointerdown", close);
    document.addEventListener("focusin", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("focusin", close);
    };
  }, []);
  return <header id="top" tabIndex={-1}>
    <nav aria-label="Main navigation" ref={nav}
      onKeyDown={e=>{if (open && e.key==="Escape") {setOpen(false);toggle.current.focus();}}}
      onClick={e=>{
        if (toggle.current.contains(e.target)) return;
        if (e.target.closest("#audiences button")) toggle.current.focus({preventScroll:true});
        setOpen(false);
      }}>
      <Link className="lpBrand" to="/welcome"><Sprout/> Market Vendor Toolkit</Link>
      <button ref={toggle} aria-expanded={open} aria-controls="audiences" aria-label="Who it’s for"
        onClick={()=>setOpen(!open)}><span className="wide">Who it’s for <ChevronDown size={16}/></span><Menu className="compact"/></button>
      <div id="audiences" hidden={!open}>
        {[crafts,selling].map((rows,i)=><div key={i}>
          <b>{i ? "How you sell" : "What you make"}</b>
          {rows.map(([id,title])=><Link key={id} to={id==="for-bakers"?"/for-bakers":"/welcome#"+id}>{title}</Link>)}
        </div>)}
        <div className="compact"><Link state={state} to="#pricing">Pricing</Link>{account}{start}</div>
      </div>
      <Link state={state} to="#tools"><span className="wide">Explore all tools</span><span className="compact">All tools</span></Link>
      <div className="wide"><Link state={state} to="#pricing">Pricing</Link>{account}{start}</div>
    </nav>
  </header>;
}

function Index({ rows, visible }) {
  return <div className="lpIndex">{rows.map(([id,title,copy,...keys]) =>
    <article hidden={!visible(id)} id={id} key={id} tabIndex={-1}>
      <h3><Link to={id==="for-bakers"?"/for-bakers":"/welcome"+catalog.find(t=>t.key===keys[0]).path}>{title} →</Link></h3>
      <p>{copy}</p><div className="lpLinks">{keys.map(key=><Preview key={key} id={key}/>)}</div>
    </article>)}</div>;
}

export function Shelf({shot}) {
  return <div className="lpShelf">
    <article><h3>Strawberry jam</h3><p>Find Wednesday’s 18 jars by lot number.</p>
      {shot("jam",990,224,"Preserved Foods · Lot SJ-0609")}
      <Preview id="preserved-foods">Explore Preserved Foods →</Preview>
    </article>
    <article><h3>Cinnamon sugar</h3><p>Scale the blend to 100 ounces for thirty 3-ounce jars and 10 ounces left in bulk.</p>
      {shot("blend",...sizes.blend,"Spice Kitchen · 90 oz sugar and 10 oz cinnamon")}
      <Preview id="spice">Explore Spice Kitchen →</Preview>
    </article>
  </div>;
}

const examples = [
  ["Baking","baking","bake","Two batches. One oven.","24 loaves of sesame sourdough","Plan your bake","See when to preheat, load the oven and pack the last batch."],
  ["Growing","planting","grow","What’s ready to harvest?","Radish shoots · Sow June 7 for June 17","Plan your harvest","Check planting dates and upcoming harvests across your crops."],
  ["Preserving","preserved-foods","preserve","Find that batch of jam.","18 jars of strawberry jam · Lot SJ-0609","Look up a batch","Find the lot number for the strawberry jam your regulars keep asking for."],
  ["Flowers","flower-studio","flower","A bouquet worth repeating.","5 zinnias, 4 cosmos and 3 snapdragons · $8.65","Build a bouquet","Keep your favorite arrangements together for the next order."],
  ["Livestock","herd-tracker","herd","Get to know your herd.","Hazel · Jersey cow, daughter of Clover and Jasper","Track your herd","Look up individual animals by name and check their records."],
  ["Making","farm-apothecary","make","From wax to finished candle.","Cedar candle · Poured June 3, ready June 17","Organize a batch","Keep the materials and process for each batch of candles together."],
];

function Home({trial,terms,shot}) {
  const [selected,select] = useState(0);
  const [,key,image,title,caption] = examples[selected];
  return <>
    <section className="lpSplit lead">
      <div><b>For bakers, growers &amp; makers</b>
        <h1>From what you make <em>to what you sell.</em></h1>
        <p>Plan production, manage inventory, organize orders and track sales in one place. Whether you sell from your front porch, a farmstand or a weekend market, choose the tools that fit your business.</p>
        <div className="lpLinks"><Link className="lpStart" to="#tour">Explore the toolkit <span>→</span></Link>{trial("Start free trial","lpSecondary")}</div>
        {terms}
      </div>
      <div>
        <div className="lpExamples" role="group" aria-label="Choose an example">
          {examples.map(([name],i)=><button key={name} aria-pressed={i===selected} onClick={()=>select(i)}>{name}</button>)}
        </div>
        <div className="lpProof" aria-live="polite" aria-atomic="true">
          <b>{catalog.find(tool=>tool.key===key).title}</b><h2>{title}</h2>
          {shot(image,...sizes[image],caption,true)}
        </div>
      </div>
    </section>
    <section id="tour" tabIndex={-1}>
      <b>Inside the toolkit</b><h2>What are you making this week?</h2>
      <div className="lpGrid">{examples.map(([,id,,,,heading,copy])=>
        <article key={id}><h3>{heading}</h3><p>{copy}</p>
          <Preview id={id}>{catalog.find(t=>t.key===id).title} ↗</Preview>
          {id==="baking" && <Link to="/for-bakers">For Bakers →</Link>}
        </article>)}
      </div>
    </section>
  </>;
}

function Pricing({plans,trial,count}) {
  const descriptions = {
    basic:"Choose any two tools. A home baker might pair Baking Planner with Orders.",
    growth:"Choose any four. Try Baking Planner, Preserved Foods, Spice Kitchen and Inventory.",
    pro:"Use all "+count+" tools, including the full bakery and farmstand workflow."
  };
  return <section id="pricing" tabIndex={-1}><b>Monthly plans</b><h2>Start with the tools you actually need.</h2>
    <div className="lpGrid">{plans.map(plan=><article key={plan.plan}>
      <h3>{plan.eyebrow}</h3>
      <div className="lpPrice">{plan.price.split("/")[0]}<small> / month</small></div>
      <p>{descriptions[plan.plan] || plan.description}</p>
    </article>)}</div>
    <div className="lpLinks">{trial("Start free trial →")}<small>Try all {count} tools for 15 days. No credit card required.</small></div>
  </section>;
}

function Directory({tools}) {
  const {hash} = useLocation();
  const id = hash.slice(1);
  const group = [crafts,selling].find(rows=>rows.some(([key])=>key===id));
  return <>
    <section hidden={id!=="tools"} id="tools" tabIndex={-1}>
      <b>Inside the toolkit</b><h2>Explore all tools.</h2>
      <div className="lpDirectory">{directory(tools).map(([title,keys])=>
        <div key={title}><h3>{title}</h3>{keys.map(key=><Preview id={key} key={key}/>)}</div>)}</div>
    </section>
    <section id="business" tabIndex={-1} hidden={!group && !["business","selling"].includes(id)}>
      <h2>{group===selling || id==="selling" ? "How you sell" : "What you make"}</h2>
      <div id="selling" className={group?"lpSelected":""} tabIndex={-1}><Index rows={[...crafts,...selling]} visible={key=>
        group ? key===id : (id==="selling"?selling:crafts).some(([k])=>k===key)}/></div>
    </section>
  </>;
}

export default function LandingPage({ signedIn, tools, plans, AuthBox, Story = Home }) {
  usePublicScroll();
  const {state} = useLocation();
  const [panel,setPanel] = useState(null);
  const dialog = useRef(null);
  useEffect(()=>{if (panel) dialog.current.showModal();},[panel]);
  if (signedIn && panel?.mode) return <Navigate to="/" replace/>;
  const account = signedIn ? <Link to="/">Dashboard</Link> :
    <button onClick={()=>setPanel({mode:"signin"})}>Sign in</button>;
  const trial = (label,style="lpStart") => signedIn ? <Link className={style} to="/">Open dashboard</Link> :
    <button className={style} onClick={()=>setPanel({mode:"create"})}>{label}</button>;
  const start = trial("Start free trial");
  const terms = <small>15 days free · All {tools.length} tools · No credit card required</small>;
  function shot(id,width,height,label,eager=false) {
    const phone = phoneCaptures[id];
    return <figure key={id}><button className="lpShot" aria-label={"Enlarge "+label} onClick={()=>setPanel({id,label})}>
      <picture>{phone && <source media={id==="blend"?"all":"(max-width:550px)"} srcSet={"/story/"+id+"-phone.webp"} width={phone[0]} height={phone[1]}/>}
      <img src={"/story/"+id+".webp"} width={width} height={height} loading={eager?"eager":"lazy"} alt={label}/></picture>
      <span className="lpCaption"><span>{label}</span><strong>Enlarge ↗</strong></span>
    </button></figure>;
  }
  return <main className="lp">
    <Header account={account} start={!signedIn && start}/>
    <Story {...{trial,terms,shot}}/>
    <Directory tools={tools}/>
    <Pricing plans={plans} trial={trial} count={tools.length}/>
    <footer><Link className="lpBrand" to="/welcome"><Sprout/> Market Vendor Toolkit</Link><Link state={state} to="#tools">All tools</Link>
      <button className="mvtPrivacyLink" onClick={()=>window.dispatchEvent(new Event("mvt-privacy"))}>Privacy &amp; cookies</button><Link state={state} to="#top">Back to top ↑</Link></footer>
    <dialog ref={dialog} aria-label={panel?.label || "Account access"} className={panel?.id ? "lpZoom" : ""} onClose={()=>setPanel(null)}>
      <button className="lpClose" aria-label="Close" onClick={()=>dialog.current.close()}><X size={20}/></button>
      {panel?.id ? <div tabIndex={0}><img alt={panel.label} src={"/story/"+panel.id+".webp"}/></div> :
        panel && <AuthBox initialMode={panel.mode}/>}
    </dialog>
  </main>;
}
