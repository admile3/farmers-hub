import { Eye } from "lucide-react";
import ModuleHero from "./ModuleHero.jsx";

// Examples are static. A preview never mounts the editor or queries the vendor’s records.
const examples = {
  baking: ["Saturday sourdough bake", "Plan the starter feed and oven schedule before mixing the dough. Print the production sheet for bake day.",
    ["Loaves", "24"], ["Loaves per bake", "6"], ["Oven loads", "4"]],
  butcherboard: ["Breaking down a lamb", "Record the finished cuts and their weights, then send the packaged meat to inventory for pricing.",
    ["Chops", "10 lb"], ["Roasts", "12 lb"], ["Ground lamb", "8 lb"]],
  calendar: ["A busy Friday", "Spot a pickup that falls during market setup and reschedule it before promising a time to your customer.",
    ["Market setup", "3 pm"], ["Pickup", "3:30 pm"], ["Market opens", "4 pm"]],
  customers: ["Following up with a café", "Keep a buyer’s preferences with their contact details so you know what to offer when you call.",
    ["Customer", "Oak Street Café"], ["Interested in", "Rye loaves"], ["Follow up", "Tuesday"]],
  "daily-operations": ["Morning cooler check", "Scan the cooler’s tag, log the reading and see which checks still need attention before opening.",
    ["Reading", "38 °F"], ["Checks done", "5 of 6"], ["Still due", "Cooler B"]],
  "farm-apothecary": ["Lavender soap batch", "Record materials on pour day, track the cure and add the finished bars to stock when they’re ready.",
    ["Batch", "Lavender 04"], ["Yield", "46 bars"], ["Stage", "Curing"]],
  "flower-studio": ["Planning market bouquets", "Pick stems from your Flower Garden, price one arrangement and scale the recipe for the whole market.",
    ["Bouquets", "12"], ["Stems each", "8"], ["Stems needed", "96"]],
  "herd-tracker": ["Tracking a spring calf", "Review an animal’s history and care expenses before deciding when to sell or transfer it for processing.",
    ["Animal", "Clover"], ["Tag", "A-17"], ["Care costs", "$84.50"]],
  inventory: ["Restocking berry jam", "Compare the jars on the shelf with your target stock and decide how many to make in the next batch.",
    ["On hand", "8 jars"], ["Target stock", "24 jars"], ["Shortfall", "16 jars"]],
  lists: ["Packing the market van", "Reuse last week’s checklist and see what still needs to go in the van before you leave.",
    ["Checklist", "Market gear"], ["Packed", "11 of 12"], ["Still needed", "Card reader"]],
  market: ["Packing for Saturday", "Set aside the loaves promised to pickup customers before deciding how many to display at the stall.",
    ["Loaves packed", "36"], ["Reserved", "8"], ["For the stall", "28"]],
  orders: ["A bakery pickup", "Check the pickup date, confirm the items and see how much to collect when the customer arrives.",
    ["Order total", "$48"], ["Paid", "$20"], ["Balance due", "$28"]],
  "permit-grants": ["Renewing a processor permit", "Keep the current PDF and renewal deadline together. Set a reminder early enough to gather the paperwork.",
    ["Renewal", "March 31"], ["Reminder", "30 days before"], ["Attachment", "Permit.pdf"]],
  planting: ["Succession planting lettuce", "Stagger sowing dates and track each planting separately so the next crop is growing before the first harvest.",
    ["First sowing", "April 3"], ["Second sowing", "April 17"], ["Spacing", "14 days"]],
  "preserved-foods": ["A batch of dill pickles", "Keep the recipe, batch readings and jar count together, then move the finished jars into stock.",
    ["Batch", "Dill 07"], ["Jar size", "16 oz"], ["Yield", "18 jars"]],
  pricing: ["Pricing a jar of honey", "Compare cost with retail and wholesale prices before agreeing to a bulk order.",
    ["Cost per jar", "$4.50"], ["Retail price", "$10.00"], ["Retail margin", "55%"]],
  sales: ["Saturday market takings", "Record each sale or enter a daily total. Compare markets in Reports and export the numbers for your books.",
    ["Cash", "$145"], ["Card", "$235"], ["Total sales", "$380"]],
  spice: ["Scaling a taco seasoning blend", "Save the ingredient ratios once. Use Batch Scaler to work out the amounts for a larger run.",
    ["Bags", "20"], ["Per bag", "2 oz"], ["Blend needed", "40 oz"]],
  "thermal-printer": ["Printing labels for market day", "Upload the label designs, choose quantities and arrange the print order to match your packing line.",
    ["Honey labels", "24"], ["Jam labels", "18"], ["Print queue", "42 labels"]]
};

export default function ToolPreview({ tool, paid, signedIn, Link }) {
  const [title, detail, ...stats] = examples[tool.key];
  const Icon = tool.icon;
  return (
    <div className="modulePage toolPreview">
      <ModuleHero title={tool.title} icon={Icon} accent={tool.accent} eyebrow="Tool preview" description={tool.description} />
      <section className="workspacePanel previewScenario">
        <p className="eyebrow">Sample data</p>
        <h3>{title}</h3>
        <p>{detail}</p>
        <dl>
          {stats.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="workspacePanel previewOffer">
        <div>
          <h3><Eye size={18} aria-hidden="true" />{paid ? "Explore your options" : "Want to use " + tool.title + "?"}</h3>
          <p>{paid ? "This tool isn’t included in your plan. To review upgrade options, select Manage Billing in Account Settings." :
            signedIn ? "Choose a plan to start using this tool with your own data." : "Try all tools free for 15 days."}</p>
          <ul className="previewPrices">
            <li><b>Basic</b> 2 tools · $5/month</li>
            <li><b>Growth</b> 4 tools · $10/month</li>
            <li><b>Pro</b> All tools · $15/month</li>
          </ul>
        </div>
        <div className="previewLinks">
          <Link className="primaryButton" to={paid ? "/account-settings" : "/subscribe"}>
            {paid ? "Review subscription" : signedIn ? "View plans" : "Explore free trial"}
          </Link>
          <Link className="secondaryButton" to="/">Browse all tools</Link>
        </div>
      </section>
    </div>
  );
}
