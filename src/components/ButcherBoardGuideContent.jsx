import { Beef, ClipboardList, DollarSign, PackageCheck } from "lucide-react";
import StatCard from "./StatCard.jsx";

const steps = [
  ["Batches", "Find a processing batch", "Search by batch, processor, animal or cut. Select a batch to edit it, or choose Manual Batch to start without a Herd Tracker record."],
  ["Ready Queue", "Start with Herd Tracker", "Select animals or groups marked Ready for Processing. Choose Create From Selected to bring their head count and cost into Batch Details."],
  ["Batch Details", "Record weights and costs", "Enter the processor, dates, weights and fees. Check the yield estimates as you go. Batch Details and Cuts & Costs share one Save Changes button."],
  ["Cuts & Costs", "Price finished products", "Add a product for each cut. Enter its name, quantity and unit. Check the allocated cost or set a manual unit cost before entering retail and wholesale prices."],
  ["After saving", "Update stock and pricing", "Use Add to Products to send prices to Products & Pricing. Use Add to Inventory to increase stock. Check your inventory before adding the same cuts again."]
];

export default function ButcherBoardGuideContent() {
  return (
    <div className="moduleGuideContent">
      <div className="moduleGuidePreview moduleGuideStatPreview">
        <StatCard icon={ClipboardList} label="Active Batches" value="3" sub="processing batches" accent="livestock" />
        <StatCard icon={Beef} label="Ready Queue" value="2" sub="from Herd Tracker" accent="orders" />
        <StatCard icon={PackageCheck} label="Ready Products" value="5" sub="finished products" accent="inventory" />
        <StatCard icon={DollarSign} label="Total Cost" value="$2,840" sub="source + processing" accent="pricing" />
      </div>
      {steps.map(([section, title, description]) => (
        <section key={section} className="moduleGuideSection">
          <div className="moduleGuideStepText">
            <span className="moduleGuideStepNumber">{section}</span>
            <h3>{title}</h3>
            <p>{description}</p>
          </div>
        </section>
      ))}
    </div>
  );
}
