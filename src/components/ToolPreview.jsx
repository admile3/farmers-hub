import { useLocation, useNavigate } from "react-router-dom";
import { useRef, useState } from "react";
import { ArrowLeft, Eye, Maximize2, X, RotateCcw } from "lucide-react";
import SupplyManager from "../modules/SupplyManager.jsx";
import BakingPlanner from "../modules/BakingPlanner.jsx";
import { tours } from "./toolTours.js";

function ScreenTour({ tool }) {
  const [step, setStep] = useState(0);
  const zoom = useRef(null);
  const screens = tours[tool.path.slice(1)];
  const [number, title, text] = screens[step];
  const src = "/tour" + tool.path + "-" + number + ".webp";
  return <section className="workspacePanel tourLayout">
    <div>
      <p className="eyebrow">Guided tour · Sample data</p>
      <h1>{tool.title}</h1>
      <div className="tourSteps">
        {screens.map(([id, label], i) => (
          <button key={id} type="button" aria-pressed={i === step} onClick={() => setStep(i)}>
            <span>{i + 1}</span>{label}
          </button>
        ))}
      </div>
      <p aria-live="polite">{text}</p>
    </div>
    <button className="tourScreen" onClick={() => zoom.current.showModal()} aria-label={"Enlarge " + title}>
      <img src={src} alt={title} width="1280" height="900"/>
      <span><Maximize2 size={16}/> Enlarge</span>
    </button>
    <dialog ref={zoom} className="tourZoom" aria-label={title}>
      <div><strong>{title}</strong><button className="secondaryButton" aria-label="Close" onClick={() => zoom.current.close()}><X size={18}/></button></div>
      <section><img src={src} alt={text}/></section>
    </dialog>
  </section>;
}

export default function ToolPreview({ tool, paid, signedIn, Link, available = false }) {
  const navigate = useNavigate();
  const { state } = useLocation();
  const [reset, setReset] = useState(0);
  return (
    <div className="modulePage toolPreview">
      <div className="tourHome">
        {state?.fromBaker ? <button className="secondaryButton" onClick={()=>navigate(-1)}>Back to the bake</button> :
          ["preserved-foods","spice","baking"].includes(tool.key) && <Link className="secondaryButton" to="/for-bakers">For Bakers</Link>}
        <Link className="secondaryButton" to="/welcome"><ArrowLeft size={17} aria-hidden="true"/> Return to Home</Link>
      </div>
      {tool.key === "supply-manager" ? <>
        <ScreenTour tool={tool}/>
        <div className="workspacePanel tourBanner"><span><strong>Try Supply Manager with sample data.</strong> Enter <strong>SUP-100</strong> below and choose “Add to list”. Open “Reorder List” to see two cases of jars grouped under Glassworks.</span>
        <button className="secondaryButton" onClick={()=>setReset(value=>value+1)}>Reset demo</button></div>
        <SupplyManager key={reset} preview/>
      </> : tool.key === "baking" ? <>
        <div className="workspacePanel tourBanner">
          <div><strong>Try a sample bake</strong> · Change a loaf quantity and check the dough total or Production Sheet. Saving and printing are off.</div>
          <button className="secondaryButton" onClick={() => setReset(value => value + 1)}><RotateCcw size={16}/> Reset demo</button>
          <Link className="primaryButton" to={available ? tool.path : "/subscribe"}>
            {available ? "Open my planner" : signedIn ? "View plan options" : "Start free trial"}
          </Link>
        </div>
        <BakingPlanner key={reset} preview />
      </> : <ScreenTour tool={tool}/>}
      {available ? <div className="workspacePanel tourBanner">
        <Link className="primaryButton" to={tool.path}>Open my {tool.title}</Link>
        <Link className="secondaryButton" to="/welcome#tools">Browse all tools</Link>
      </div> :
      <section className="workspacePanel previewOffer">
        <div>
          <h3><Eye size={18} aria-hidden="true" />{paid ? "Explore your options" : "Want to use " + tool.title + "?"}</h3>
          <p>{paid ? "Review your plan to see how to add this tool." :
            signedIn ? "Choose a plan to start using this tool with your own data." : "Try all tools free for 15 days."}</p>
          <ul className="previewPrices">
            <li><b>Basic</b> Choose any 2 modules · $5/month</li>
            <li><b>Growth</b> Choose any 4 modules · $10/month</li>
            <li><b>Pro</b> All modules · $15/month</li>
          </ul>
        </div>
        <div className="previewLinks">
          <Link className="primaryButton" to="/subscribe">
            {paid ? "Review subscription" : signedIn ? "View plans" : "Explore free trial"}
          </Link>
          <Link className="secondaryButton" to="/welcome#tools">Browse all tools</Link>
        </div>
      </section>}
    </div>
  );
}
