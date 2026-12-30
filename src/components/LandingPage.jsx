import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigationType } from "react-router-dom";
import { Sprout, ArrowRight, ChevronDown, Menu, Maximize2, X, Wheat } from "lucide-react";
import { crafts, selling, directory } from "./audiences.mjs";
import catalog from "../catalog.mjs";
import "./landing.css";

const phoneCaptures = {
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
      window.scrollTo({top:positions.get(key),behavior:"instant"});
    } else if (!(action === "REPLACE" && state?.story)) {
      if (target) {
        target.focus({preventScroll:true});
        target.scrollIntoView({behavior:"instant"});
      } else window.scrollTo({top:0,behavior:"instant"});
    }
    // Unmounting a long story can clamp scrollY to the next page’s height.
    // Remember the position while the original page still owns the viewport.
    if (positions.size > 100) positions.clear();
    const remember = () => positions.set(key, window.scrollY);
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
        <div className="compact"><Link to="#pricing">Pricing</Link>{account}{start}</div>
      </div>
      <Link to="#tools"><span className="wide">Explore all tools</span><span className="compact">All tools</span></Link>
      <div className="wide"><Link to="#pricing">Pricing</Link>{account}{start}</div>
    </nav>
  </header>;
}

function Index({ rows }) {
  return <div className="lpIndex">{rows.map(([id,title,copy,...keys]) =>
    <article id={id} key={id} tabIndex={-1}>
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
      {shot("sugar",990,252,"Spice Kitchen · 100 oz of cinnamon sugar")}
      <Preview id="spice">Explore Spice Kitchen →</Preview>
    </article>
  </div>;
}

function Home({start,terms,shot}) {
  return <>
    <section className="lpSplit lead">
      <div><b><Wheat/> From kitchen to farmstand</b>
        <h1>Built for what <em>you make.</em></h1>
        <p>Plan a bake day, grow for a harvest date or turn a batch of seasoning into jars ready for the shelf. Market Vendor Toolkit brings that work together with orders, stock and sales, wherever you sell.</p>
        <div className="lpLinks"><Link className="lpStart" to="#business">Explore by business <ArrowRight/></Link>{start}</div>
        {terms}
      </div>
      <div className="lpProof"><b>Friday, June 11 · Baking Planner</b>
        <h3>Two batches. One oven.</h3>
        {shot("oven",888,471,"Sesame Sourdough · 24 loaves at Clover Lane",true)}
      </div>
    </section>
    <section id="business" tabIndex={-1}><b>What you make</b><h2>What are you making this week?</h2>
      <p>Explore as many crafts as you like. Selling from your front door? <Link to="#selling">See pickup and selling options</Link>.</p>
      <Index rows={crafts}/>
    </section>
    <section id="tour" className="lpSplit" tabIndex={-1}>
      <div><b>Friday · Baking Planner</b><h2>Six promised. Eighteen for the shelf.</h2>
        <p>See how one baker plans Friday’s work for a Saturday farmstand.</p>
        <div className="lpLinks"><Link className="lpStart" to="/for-bakers">Follow the bake <ArrowRight/></Link><Link to="#growers">Plan a harvest</Link></div>
      </div>
      {shot("mix",888,232,"Friday starts at 7:10 am with two batches of dough.")}
    </section>
    <section><b>At the farmstand</b><h2>Bread, jam and seasoning on one shelf.</h2>
      <p>While the loaves cool, check what else is ready for Saturday.</p>
      <Shelf shot={shot}/>
    </section>
    <section id="selling" tabIndex={-1}><b>How you sell</b><h2>Where do your customers find you?</h2>
      <Index rows={selling}/>
      <p>Running low on bags or jars? Group reorders by supplier in <Preview id="supply-manager"/>.</p>
    </section>
  </>;
}

export default function LandingPage({ signedIn, tools, plans, AuthBox, Story = Home }) {
  usePublicScroll();
  const [panel,setPanel] = useState(null);
  const dialog = useRef(null);
  useEffect(()=>{if (panel) dialog.current.showModal();},[panel]);
  if (signedIn && panel?.mode) return <Navigate to="/" replace/>;
  const account = signedIn ? <Link to="/">Dashboard</Link> :
    <button onClick={()=>setPanel({mode:"signin"})}>Sign in</button>;
  const trial = label => signedIn ? <Link className="lpStart" to="/">Open dashboard</Link> :
    <button className="lpStart" onClick={()=>setPanel({mode:"create"})}>{label}</button>;
  const start = trial("Start free trial");
  const terms = <small>15 days free · All {tools.length} tools · No credit card required</small>;
  function shot(id,width,height,label,eager=false) {
    const phone = phoneCaptures[id];
    return <figure><button className="lpShot" aria-label={"Enlarge "+label} onClick={()=>setPanel({id:id==="sugar"?"sugar-full":id,label})}>
      <picture>{phone && <source media="(max-width:550px)" srcSet={"/story/"+id+"-phone.webp"} width={phone[0]} height={phone[1]}/>}
      <img src={"/story/"+id+".webp"} width={width} height={height} loading={eager?"eager":"lazy"} alt={label}/></picture><span><Maximize2 size={16}/> Enlarge</span>
    </button><figcaption>{label}</figcaption></figure>;
  }
  return <main className="lp">
    <Header account={account} start={!signedIn && start}/>
    <Story {...{trial,start,terms,shot}}/>
    <section id="tools" tabIndex={-1}><b>Inside the toolkit</b><h2>Explore all tools.</h2>
      <div className="lpDirectory">{directory(tools).map(([title,keys])=>
        <div key={title}><h3>{title}</h3>{keys.map(id=><Preview id={id} key={id}/>)}</div>)}</div>
    </section>
    <section id="pricing" tabIndex={-1}><b>Monthly plans</b><h2>Choose the tools you’ll use.</h2>
      <p>A farmstand might use Baking Planner, Preserved Foods, Spice Kitchen and Inventory. A livestock farm might start with Herd Tracker and Butcher Board. Pick the combination that suits your business.</p>
      <div className="lpPlans">{plans.map(plan=><article key={plan.plan}>
        <h3>{plan.eyebrow} · {plan.price}</h3><p>{plan.description}</p>
      </article>)}</div>
      {start}{terms}<p>Choose a plan after your trial. You won’t be charged automatically.</p>
    </section>
    <footer><Sprout/><Link to="/welcome#business">Discover other businesses</Link><Link to="#tools">All tools</Link><Link to="#pricing">Pricing</Link>
      <button className="mvtPrivacyLink" onClick={()=>window.dispatchEvent(new Event("mvt-privacy"))}>Privacy &amp; cookies</button><Link to="#top">Back to top ↑</Link></footer>
    <dialog ref={dialog} aria-label={panel?.label || "Account access"} className={panel?.id ? "lpZoom" : ""} onClose={()=>setPanel(null)}>
      <button className="lpClose" aria-label="Close" onClick={()=>dialog.current.close()}><X size={20}/></button>
      {panel?.id ? <div tabIndex={0}><img alt={panel.label} src={"/story/"+panel.id+".webp"}/></div> :
        panel && <AuthBox initialMode={panel.mode}/>}
    </dialog>
  </main>;
}
