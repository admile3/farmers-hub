import {
  Beef,
  ClipboardList,
  DollarSign,
  History,
  PackageSearch,
  RefreshCcw,
} from "lucide-react";

export default function HerdTrackerGuideContent() {
  return (
    <div className="guideContent">
      <section className="guideIntro">
        <div className="guideIconCircle">
          <Beef size={26} />
        </div>

        <div>
          <h2>Herd Tracker Guide</h2>
          <p>
            Your herd and Ready Queue are saved to your account. Sign in on another device and open Herd Tracker to see saved records.
          </p>
        </div>
      </section>

      <section className="guideStepGrid">
        <article className="guideStepCard">
          <ClipboardList size={20} />
          <h3>1. Add Animal Records</h3>
          <p>
            Open Animals or Groups &amp; Lots and choose Add Animal or Add Group. Select a saved record to update it or review its timeline.
          </p>
        </article>

        <article className="guideStepCard">
          <History size={20} />
          <h3>2. Track Timeline Events</h3>
          <p>
            Log weight checks, vet treatments, feed costs, pasture moves, breeding notes, sales, losses, and general notes.
          </p>
        </article>

        <article className="guideStepCard">
          <DollarSign size={20} />
          <h3>3. Watch Cost Basis</h3>
          <p>
            Use Input Costs to save shared purchases such as feed or bedding. Allocate each purchase to animals or groups to include it in their cost basis.
          </p>
        </article>

        <article className="guideStepCard">
          <RefreshCcw size={20} />
          <h3>4. Send to Butcher Board</h3>
          <p>
            When an animal is ready for processing, mark it for Butcher Board.
            Open Ready Queue and choose Open Butcher Board to start a processing batch.
          </p>
        </article>

        <article className="guideStepCard">
          <PackageSearch size={20} />
          <h3>5. Keep Modules Separate</h3>
          <p>
            Herd Tracker manages the live animal. Butcher Board manages processing.
            Inventory tracks finished meat. Products & Pricing handles sellable items.
          </p>
        </article>
      </section>
    </div>
  );
}
