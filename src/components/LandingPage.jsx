import { useEffect, useRef, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { Sprout, ArrowUp, ArrowRight, ArrowDown, X, Maximize2, PackageCheck, ShoppingBasket, CalendarDays, Wheat, Store } from "lucide-react";
import "./landing.css";

const tour = [
  ["inventory", "Inventory", "Know what to make next.", "Six jars of honey left? Set a reorder point and see when stock runs low. Check the cost, wholesale value and retail value of everything on your shelves before you restock."],
  ["supply-manager", "Supply Manager", "Down to your last case of jars?", "Scan a shelf tag or add supplies by hand. Your reorder list groups jars, bags and labels by supplier so you can see what to buy, what it will cost and what’s still on the way.", "supply-manager-3"],
  ["orders", "Orders", "Keep pickups separate from walk-up sales.", "See who ordered what, when it’s due and how much they owe. Mark orders ready as you pack so you know which bags are waiting for pickup."],
  ["sales", "Sales", "Track sales your way.", "Record what you sold and who bought it, or enter one total at the end of the day. Review sales trends and export reports without a Square account. Already use Square? Connect it to import daily totals for the dates you choose.", "sales-3"]
];

export default function LandingPage({ signedIn, tools, plans, AuthBox }) {
  const [showTop, setShowTop] = useState(false);
  useEffect(() => {
    const update = () => setShowTop(window.scrollY > 420);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  const [panel, setPanel] = useState(null);
  const dialog = useRef(null);
  useEffect(() => {
    if (panel) dialog.current.showModal();
  }, [panel]);
  if (signedIn && panel?.mode) return <Navigate to="/" replace />;

  const start = signedIn ? <Link className="lpStart" to="/">Open dashboard <ArrowRight /></Link> :
    <button className="lpStart" onClick={() => setPanel({mode:"create"})}>Start my free trial <ArrowRight size={18}/></button>;

  function shot(id, label) {
    const [width, height] = id === "dashboard" ? [1660, 620] : ["sales-3", "supply-manager-3"].includes(id) ? [1280, 900] : [1340, 820];
    return <button className="lpShot" onClick={() => setPanel({id,label})} aria-label={"Enlarge " + label}>
      <img width={width} height={height} loading={id === "dashboard" ? "eager" : "lazy"} src={"/tour/"+id+".webp"} alt={label}/>
      <Maximize2 size={34}/>
    </button>;
  }

  return <main className="lp">
    <div className="lpHero">
      <nav tabIndex={-1} aria-label="Main navigation">
        <strong><Sprout/> Market Vendor Toolkit</strong>
        <a href="#tour">Product tour</a><a href="#tools">Tools</a><a href="#pricing">Pricing</a>
        {signedIn ? <Link to="/">Dashboard</Link> : <button onClick={() => setPanel({mode:"signin"})}>Sign in</button>}
      </nav>
      <h1>Run your small business<br/><em>without the guesswork.</em></h1>
      <p>Plan what to make, price it for profit and track every sale. One workspace for bakers, makers and growers, whether you sell from a stand, a shop, your porch or a market.</p>
      <div className="lpActions">{start}<a href="#tour">Take a tour <ArrowDown size={17}/></a></div>
      <small>15 days free · All {tools.length} tools · No credit card required</small>
      <div className="lpShowcase">
        {shot("dashboard","Garden Stand dashboard with market date, open orders and favorite tools")}
        <span><PackageCheck/> 2 orders ready</span><span><ShoppingBasket/> 6 open orders</span>
      </div>
    </div>
    <section id="tour">
      <div className="lpThree">
        {[[Wheat,"Before you make a batch","Scale a bread recipe or spice blend and check your costs before setting a price."],
          [CalendarDays,"Before you sell","Check pickup orders, see what is running low and work through your packing list."],
          [Store,"When you sell","Record individual sales or enter a daily total. Export your sales report for your books."]].map(([Icon,title,text]) =>
          <article key={title}><Icon size={32}/><h3>{title}</h3><p>{text}</p></article>)}
      </div>
      {tour.map(([id,label,title,text,image = id]) => <div className="lpFeature" key={id} id={id}>
        {shot(image,label+" with sample market data")}
        <div><b>{label}</b><h2>{title}</h2><p>{text}</p>
          <Link to={"/welcome/"+id}>Explore {label} <ArrowRight size={17}/></Link>
        </div>
      </div>)}
    </section>
    <section id="tools"><b>Inside the toolkit</b><h2>Find the tools for your business.</h2>
      <div className="lpGrid">{tools.map(({key,icon:Icon,path,title}) =>
        <Link to={"/welcome" + path} key={key}><Icon size={19}/>{title}<ArrowRight size={15}/></Link>)}</div>
    </section>
    <section id="pricing"><b>Monthly plans</b><h2>Try every tool for 15 days.</h2>
      <p>Choose a plan after your trial. You won’t be charged automatically.</p>
      <div className="lpThree">{plans.map(plan => <article key={plan.plan}>
        <h3>{plan.eyebrow}</h3><strong>{plan.price}</strong><p>{plan.description}</p>
      </article>)}</div>{start}
    </section>
    {showTop && <button className="lpTop" aria-label="Back to top" title="Back to top"
      onClick={() => {
        document.querySelector(".lp nav").focus({preventScroll:true});
        window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
      }}><ArrowUp size={21}/></button>}
    <footer><Sprout/> Market Vendor Toolkit <button className="mvtPrivacyLink" type="button" onClick={() => window.dispatchEvent(new Event("mvt-privacy"))}>Privacy &amp; cookies</button> <a href="#tour">Back to tour ↑</a></footer>
    <dialog ref={dialog} aria-label={panel?.label || "Account access"} className={panel?.id ? "lpZoom" : ""} onClose={() => setPanel(null)}>
      <button className="lpClose" aria-label="Close" onClick={() => dialog.current.close()}><X size={20}/></button>
      {panel?.id ? <div><img alt={panel.label} src={"/tour/"+panel.id+".webp"}/></div> :
        panel && <AuthBox initialMode={panel.mode}/>}
    </dialog>
  </main>;
}
