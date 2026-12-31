import { Link, useLocation, useNavigate } from "react-router-dom";
import { useState } from "react";
import { PracticeBake } from "./BakeDay.jsx";
import { sampleRecipes } from "../modules/BakingPlanner.jsx";
import { calculateRecipePlan, defaultSettings } from "../lib/bakingCalculations.mjs";
import { Preview, Shelf } from "./LandingPage.jsx";

const practiceSettings = { ...defaultSettings, bakeDay: {rest:false} };
const practicePlans = sampleRecipes().map((recipe, index) =>
  calculateRecipePlan(recipe, [12, 6, 4][index], {tempF:74, humidityPct:52}, practiceSettings)
);

function Step({number, day, title, children, proof, intro, more, story, update}) {
  const heading = <><b>{number} · {day}</b><h2>{title}</h2></>;
  const id = "step-"+number;
  if (!more) return <section className="lpSplit lpStep" id={id} tabIndex={-1}>
    <div>{heading}{children}</div>
    <div>{proof}</div>
  </section>;
  const open = !!story[id];
  return <section className="lpStep" id={id} tabIndex={-1}>
    {heading}<p>{intro}</p>
    <details open={open} onToggle={e=>{
      if (e.currentTarget.open!==open) update({[id]:e.currentTarget.open});
    }}>
      <summary>{more}</summary>
      <div className="lpSplit"><div>{children}</div><div>{proof}</div></div>
    </details>
  </section>;
}

const endings = [
  ["stand","Farmstand","Set six behind the counter. Put eighteen on the shelf."],
  ["porch","Home pickup","Six loaves have names on the bags. Eighteen are available."],
  ["market","Farmers market","Pack six for pickup and eighteen for the table."],
];

function Saturday({shot, story, update}) {
  const [id, label, heading] = endings.find(([key])=>key===story.ending) || endings[0];
  function select(index) {
    const key = endings[index][0];
    update({ending:key});
    document.getElementById("tab-"+key).focus();
  }
  function move(e,index) {
    const count = endings.length;
    const target = {Home:0,End:count-1,ArrowLeft:(index+count-1)%count,ArrowRight:(index+1)%count}[e.key];
    if (target !== undefined) {e.preventDefault();select(target);}
  }
  return <section id="saturday" tabIndex={-1}>
    <b>06 · Saturday, June 12</b><h2>Get Saturday’s orders ready.</h2>
    <p>Where will people pick up their bread? Try three ways to sell the same 24 loaves.</p>
    <div className="lpTabs" role="tablist" aria-label="Pickup location">
      {endings.map(([key,name],i)=><button key={key} id={"tab-"+key} role="tab" aria-controls="pickup"
        tabIndex={key===id?0:-1} aria-selected={key===id} onKeyDown={e=>move(e,i)} onClick={()=>select(i)}>{name}</button>)}
    </div>
    <div id="pickup" role="tabpanel" tabIndex={0} aria-labelledby={"tab-"+id} className="lpSplit">
      <div><h3>{heading}</h3>
        {id==="stand" && <>
          <p>Mark both Farm pickup orders Ready in <Preview id="orders"/>. You set aside Jamie’s two and Robin’s four yourself.</p>
          <p>At noon, check off the shelf count in <Preview id="daily-operations"/>. Seven walk-up sales leave eleven on display. Count the bags behind the counter separately and update <Preview id="inventory"/>.</p>
          <p>At closing, enter the day’s total in <Preview id="sales"/>. A total alone won’t update the shelf count.</p>
        </>}
        {id==="porch" && <>
          <p>Choose Other in <Preview id="orders"/>. Add a note for Jamie, “Front porch, Saturday at 9 am. Two loaves in the bag marked Jamie.”</p>
          <p>Mark the order Ready. A $4 deposit on $16 leaves $12 due at pickup. Robin’s four bags bring the pickup count to six.</p>
        </>}
        {id==="market" && <>
          <p>Check the Ready Market pickup orders in <Preview id="orders"/>. In <Preview id="market"/>, choose June 12 and the same saved Sesame Sourdough, sold by the loaf.</p>
          <p>The pickup reference includes Jamie’s two and Robin’s four. Check locations if you work two markets that day. The count spans markets. Choose 24 and check off the packed bread yourself.</p>
          {shot("pack",513,332,"Market Prep Planner · 24 packed, including six for pickup")}
        </>}
      </div>
      {shot(id,990,584,label+" · Two orders, six loaves due Saturday")}
    </div>
  </section>;
}

export default function BakerStory({trial,terms,shot}) {
  const location = useLocation();
  const navigate = useNavigate();
  const story = location.state?.story || {};
  function update(values) {
    navigate(location,{replace:true,state:{story:{...story,...values}}});
  }
  const [started,setStarted] = useState(false);
  function begin() {
    setStarted(true);
    const section = document.getElementById("bake-day");
    section.focus({preventScroll:true});
    section.scrollIntoView({behavior:"instant"});
  }
  const quantity = story.single ? 1 : 24;
  return <>
    <section className="lpSplit lead">
      <div><b>Baking Planner</b>
        <h1>Your recipes. Your oven. <em>Your bake day, planned.</em></h1>
        <p>Six loaves are already promised. You want eighteen more for Saturday. Find out what ingredients you need, when to start mixing and how to get everything through one oven.</p>
        <div className="lpLinks">
          <button className="lpStart" onClick={begin}>Try a live bake →</button>
          <Link state={location.state} to="#step-01">See how it works</Link>
        </div>
        {terms}
        <div className="lpCompanions">Also stocking your stand with jam or seasonings?
          <div className="lpLinks"><Preview id="preserved-foods"/><Preview id="spice"/></div>
        </div>
      </div>
      <div className="lpProof"><b>Clover Lane · Sesame Sourdough</b><h2>Two batches. One oven.</h2>
        {shot("bake",1128,674,"Friday · 24 loaves, preheat at 12:35 pm",true)}
      </div>
    </section>
    <section className="lpPractice" id="bake-day" tabIndex={-1}>
      <b>Practice bake · Three recipes, one oven</b>
      <h2>What happens when your dough needs another five minutes?</h2>
      <p>Try +5 min and check the timeline for country sourdough, whole wheat and focaccia. This practice bake resets when you leave. It’s separate from Clover Lane’s 24 loaves.</p>
      {started ? <PracticeBake plans={practicePlans} settings={practiceSettings}/> :
        <button className="lpStart" onClick={begin}>Start practice bake →</button>}
      <div className="lpLinks">Ready to plan your own bake? {trial("Start free trial","lpSecondary")}</div>
    </section>
    <Step number="01" day="Thursday, June 10" title="Start with your recipe." proof={
      <div className="lpScale">
        <h3>Sesame Sourdough</h3>
        <div className="lpTabs" role="group" aria-label="Compare recipe quantities">
          {[1,24].map(n=><button key={n} aria-pressed={quantity===n} onClick={()=>update({single:n===1})}>{n===1?"1 loaf":"24 loaves"}</button>)}
        </div>
        <dl aria-live="polite">{[["Bread flour",500],["Water",350],["Starter",100],["Sesame seeds",20],["Salt",10]].map(([ingredient,g])=>
          <div key={ingredient}><dt>{ingredient}</dt><dd>{(g*quantity).toLocaleString("en-US")} g</dd></div>)}</dl>
      </div>}>
      <p>Open your usual sesame sourdough and plan a run of 24.</p>
      <p>At Clover Lane, our fictional bakery, finished stock starts at zero. Jamie’s two and Robin’s four make six. You decide to bake eighteen more and enter 24 in <Preview id="baking"/>.</p>
      {shot("plan",939,167,"Sesame Sourdough · Saved recipe for 24 loaves")}
      <p>Compare the recipe weights for one loaf and the full run, before planning buffers.</p>
    </Step>
    <Step number="02" day="Thursday · Pantry" title="Check the pantry before you shop."
      intro="See how much flour you’ll need and what’s already on the shelf." more="See the flour shortage and restock" {...{story,update}}
      proof={shot("pull",1418,434,"Ingredient pull · 12 kg of bread flour needed, 10 kg on hand. Short by 2 kg.")}>
      <p>Match the flour, seeds and salt to your pantry. Buy 4 kg of flour and update the count to 14 kg before mixing.</p>
      <p>The starter pull includes 10% extra. Prepare 2,640 g and use 2,400 g in the dough.</p>
    </Step>
    <Step number="03" day="Thursday · Label" title="Review the ingredients."
      intro="Check the suggested allergens against the ingredients you use." more="Review wheat, sesame and the starter" {...{story,update}}
      proof={shot("review",1374,543,"Allergen review · The starter still needs a human check.")}>
      <p>Read the flour and sesame packaging. Verify wheat and sesame, check the starter’s flour and water, and add any subingredients. Decide separately whether to add a cross-contact warning.</p>
      <p>Check the confirmation box only after reviewing the label yourself.</p>
    </Step>
    <Step number="04" day="Friday, June 11" title="Make room in the oven."
      proof={shot("steps",1236,1113,"Baking Planner · Friday’s production sheet, from mixing to packing")}>
      <p>See Friday’s work in order, from the first task to the last batch.</p>
      <p>Start the mixer at 7:10 am. Preheat the deck oven to 450°F at 12:35 pm. It holds twelve loaves, so the first load goes in at 1:20 pm and the second at 2:05 pm.</p>
      <p>Allow time for cooling. Pack and label from 3:50 to 4 pm.</p>
      <div className="lpLinks"><button className="lpStart" onClick={begin}>Try the countdown ↑</button><Preview id="baking">Open Baking Planner →</Preview></div>
    </Step>
    <Step number="05" day="Friday · Finished goods" title="Count what came out."
      intro="Confirm the 24 loaves you baked and update the pantry." more="Check usage and finished inventory" {...{story,update}}
      proof={shot("finish",1320,1659,"Finish Bake Cycle · Enlarge to review actual usage and both pantry options.")}>
      <p>Check actual use against the plan. After 12 kg of flour, 480 g of seeds and 240 g of salt, you have 2 kg, 120 g and 260 g left respectively.</p>
      <p>Choose “Deduct pantry &amp; add finished goods” to bring <Preview id="inventory"/> from zero to 24. “Save &amp; deduct pantry” updates ingredients alone.</p>
      {shot("stock",948,314,"Inventory · 24 loaves in stock before packing")}
    </Step>
    <Saturday {...{shot,story,update}}/>
    <section className="lpMixed" id="shelf" tabIndex={-1}>
      <b>Clover Lane · Beyond bread</b>
      <h2>What goes on the shelf beside your bread?</h2>
      <p>The strawberry jam is yours, too. So is the cinnamon sugar. Plan your next batch of preserves or work out how much seasoning will fill the jars you have on hand.</p>
      <Shelf shot={shot}/><Link state={location.state} to="#tools">See every tool →</Link>
    </section>
    <Step number="07" day="Next week" title="Remember the regulars."
      intro="Jamie wants the same two loaves next week. What did you set aside last time?" more="See Jamie’s order and follow-up" {...{story,update}}
      proof={<>
      {shot("history",483,243,"Jamie’s linked order · Two loaves for $16")}
      {shot("follow",513,231,"Customers · Follow-up set for June 16")}
    </>}>
      <p>After pickup, record the balance paid and mark the order Completed. Record the sale separately in <Preview id="sales"/> or include it in your daily total, just once.</p>
      <p>Open Jamie’s history in <Preview id="customers"/>. Set a follow-up for Wednesday, June 16, then contact Jamie yourself.</p>
    </Step>
    <section id="paperwork" tabIndex={-1}>
      <b>08 · Optional paperwork</b>
      <details open={!!story.grant} onToggle={e=>{if(e.currentTarget.open!==!!story.grant) update({grant:e.currentTarget.open});}}>
        <summary>Looking at a bigger oven?</summary>
        <div><p>Check the equipment grant you submitted and pull up the paperwork when you need it.</p>
          <p>You marked the grant Submitted on June 8 in <Preview id="permit-grants"/> and attached the oven quote. You keep the status current. Open <Preview id="calendar"/> to check the separate July 1 permit renewal.</p>
          <div className="lpShelf">{shot("grant",504,560,"County Economic Development · Oven quote.pdf")}{shot("renew",555,741,"Calendar · Bakery permit renewal on July 1")}</div>
        </div>
      </details>
    </section>
    <section><b>Your workspace</b><h2>Build your own combination.</h2>
      <p>Start with two tools for a home bakery, Baking Planner and Orders. For a four-tool stand, choose Baking Planner, Preserved Foods, Spice Kitchen and Inventory.</p>
      <p>These are examples you can mix and match. The full Clover Lane story uses more than four tools.</p>
      <div className="lpLinks">{trial("Plan my first bake")}<Link state={location.state} to="#tools">Browse all tools</Link></div>{terms}
    </section>
  </>;
}
