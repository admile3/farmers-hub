# Market Vendor Toolkit | Public website implementation brief

**Revision 2 · Brand Studio E · 31 December 2026**  
Repository [admile3/farmers-hub](https://github.com/admile3/farmers-hub) · Base branch `market-vendor-toolkit-ui` · React, React Router, Vite, Vercel

## Assignment for Codex

Continue the existing local pilot through 9495bad1, preserving 5981db35 and 450e5c0c. Confirm the implementation exists before editing. These are local references and may be absent from GitHub. Do not reset or discard work. The approved Brand Studio homepage supersedes the original long homepage. Keep changes local for review.

Implement the public homepage and one complete **For Bakers** page in a reviewable preview. Start from the latest development branch above, follow repository instructions and respect existing work. Check the current source before editing. Work on an isolated task branch based on that branch if the environment requires one. Keep the two milestones in separate commits. Complete both in the same task, then stop for owner review before expanding to other audiences or promoting to main. No production deployment, merge, billing changes or public announcements.

**The acceptance scenario** is a farmstand that earns 80% of sales from bread and the rest from jam and seasonings. Someone arriving directly on the baker page must be able to explore preserves and spice blending immediately, return to the same spot and choose tools across all three crafts. They can browse everything without signing up. Their first click never determines account settings, permissions, selected modules or plan.

## 1. Creative direction

Aim for the feel of a working producer’s recipe book. Give one real product and one useful decision the most space. Lead with a legible capture of the actual app showing that decision. Photography is optional and requires Adam’s approval.

- Follow [New England Market](../BRAND_GUIDELINES.md) exactly. Preserve the sprout and wordmark. Use Georgia bold headings, DM Sans body and controls. Keep product captures unaltered. Desktop headline 64px, phone 39px, line height 1.09, tracking -0.04em. Body 18px desktop and 16px phone. Secondary headings 43px and 32px.
- Use 86% desktop width capped at 1200px and 90% on phones. Desktop header 82px, hero 43fr 54fr with 5% gap and 62px top / 68px bottom padding. Panel 10px radius and 28px 30px padding. Buttons 7px radius. Use thin rules and open columns. On phone use natural single-column reflow, 36px hero padding, 18px panel padding and 65px header as guides. Do not copy studio zoom or fixed simulation widths.
- No floating metric badges, repeated pill headings, decorative gradients, auto-rotating slides or generic icon tiles. Use a single quiet transition on disclosure and image enlargement. Honor reduced motion. Never require scroll animation to reveal copy.
- At small widths use a single column, short headline, primary action and a meaningful image crop. Keep the route to all tools visible outside the collapsed menu, labeled “All tools” if needed. Use an unobtrusive compact header. Keep focused elements and anchor targets clear of it.

### Asset plan

Follow the marketing visuals rules in AGENTS.md. Do not generate imagery in Codex, even for review. Exclude the generated loaf and farmstand scenes. Capture the actual app using local fictional data. Report any desired photography separately with subject, placement, dimensions, aspect ratio and phone crop. Continue without it.

| Placement | App capture or approved asset | Detail that must remain readable |
|---|---|---|
| Home lead | Six selectable examples described below | Readable decisions and results |
| Mixed farmstand | Preserved Foods and Spice Kitchen in the baker story | Batch details and actual calculated results |
| Baker lead | Actual 24-loaf production schedule | Oven times and batches |
| Planning | Pantry pull and allergen review, separate frames | Required vs available and the review control |
| Friday | Production schedule and completion dialog | Task times and both completion choices |
| Saturday | Order details, stand count or market packing row | Fulfillment type and correct quantities |
| Beyond bread | Real app captures of a preserve batch and a seasoning blend | Distinct links to each tool |

Use genuine screenshots with fictional data. Only use photography supplied or approved by Adam with appropriate usage rights. Inspect existing assets before adding files. Use local, read-only fixture rendering for screenshots if supported. Never write sample records to shared Firebase or use personal data. If an image is unavailable, use a polished type-led section with a clearly labeled worked example and a link to the real tool preview. Do not fabricate app screenshots or leave blank placeholders. List missing assets for review. Supply image dimensions, responsive sizes, appropriate alt text and lazy loading below the fold. Keep the first image eager. Allow keyboard-accessible enlargement for detailed screenshots.

## 2. Milestone one | Public homepage and shared navigation

**Header** · Wordmark, Who it’s for, Explore all tools, Pricing, Sign in, Start free trial. Reuse the existing Dashboard action for signed-in visitors. Make the menu work with click, touch, keyboard and Escape. Never require hover. A visitor should reach the full directory in one action from either page.

**Who it’s for** should have two clearly labeled groups. All items below have a real destination in the pilot. Only the baker story requires a new route. Build the remaining short introductions as anchored sections or accessible disclosures on the homepage, each with links to the existing previews. Use meaningful section headings, a short story and a tool link so a visitor never lands at a dead end.

| What you make | Destination | Short introduction and preview links |
|---|---|---|
| For Bakers | /for-bakers | Plan 24 loaves around six preorders. Baking Planner and Orders. |
| Spice blends | #spices | Turn 100 ounces of seasoning into thirty 3-ounce jars and keep track of the 10 ounces left in bulk. Spice Kitchen and Inventory. |
| Pickles & preserves | #preserves | A regular wants the same dills you made in July. Pull up the lot notes and plan the next batch by jar count. Preserved Foods and Inventory. |
| Soap & candles | #apothecary | Which bars will finish curing before the craft fair? Farm Apothecary and Calendar. |
| Flowers | #flowers | Start with your ZIP code, explore flowers for your zone and assemble a bouquet stem by stem. Flower Studio and Inventory. |
| Produce | #growers | Work back from Thursday’s restaurant delivery to find a sowing date. Planting Scheduler and Calendar. |
| Livestock & meat | #livestock | Look up an animal’s parents and health history. For meat sales, follow a processing-ready animal through to packaged cuts. Herd Tracker and Butcher Board. |

| How you sell | Homepage anchor | Demonstrate |
|---|---|---|
| Home pickup | #home-pickup | A named order, a balance and a pickup note in Orders. |
| Farmstands | #farmstands | A midday shelf count, a recurring restock check and a closing total. Inventory, Daily Operations and Sales. |
| Farmers markets | #farmers-markets | Review matching pickups before packing the table stock. Orders and Market Prep Planner. |
| Makers markets | #makers-markets | Check custom Event pickup orders and reset a display checklist. Orders and Lists. |
| Direct orders & wholesale | #direct-orders | Look up a shop’s last order and set a follow-up date. Customers and Orders. |

### Homepage copy and sequence

Use Toolkit-Brand-Studio.html with E and Georgia if available. Implement only the preview content. Keep functional navigation, trial, privacy and account flows. No studio controls, simulated signups or additional homepage story sections.

1. Forest header with the marigold “Start free trial” at the far right for signed-out desktop visitors. Keep a visible mobile trial action in the hero. Left hero eyebrow “For bakers, growers & makers”. Headline “From what you make to what you sell.” Set “to what you sell.” in marigold. Body “Plan production, manage inventory, organize orders and track sales in one place. Whether you sell from your front porch, a farmstand or a weekend market, choose the tools that fit your business.” Actions “Explore the toolkit” scrolls to the six examples and “Start free trial” opens the real signup. Keep verified trial terms underneath.
2. Right hero panel with six text selectors immediately above the white example window. Show Baking initially. Keep selections manual, keyboard accessible and underlined. At phone width use two rows of three. Switch module label, headline, capture, caption and accessible enlargement together. Reserve stable space, avoid distorted crops and defer noninitial captures. Browsing never changes the account.
3. Powder blue “Inside the toolkit” section headed “What are you making this week?” Use two rows of three open columns with blue top rules, short benefit statements and underlined module links. Stack on phones. Keep these headings in order “Plan your bake”, “Plan your harvest”, “Look up a batch”, “Build a bouquet”, “Track your herd”, “Organize a batch”. Make /for-bakers easy to reach. Keep spices, all seven crafts and five selling situations accessible via existing navigation and functional deep links. Put secondary content in accessible disclosures or the directory, preserving #tools, #tour and #pricing. Keep the full directory one action away.
4. Immediately follow with white “Monthly plans” headed “Start with the tools you actually need.” Three equal open columns, thin heritage blue rules, Georgia plan titles, bold 38px DM Sans prices with small / month labels. Basic $5 “Choose any two tools. A home baker might pair Baking Planner with Orders.” Growth $10 “Choose any four. Try Baking Planner, Preserved Foods, Spice Kitchen and Inventory.” Pro $15 “Use all 20 tools, including the full bakery and farmstand workflow.” Single shared forest trial button below, then verified reassurance. No recommended tier, badges or boxed cards. Use live plan data and flag discrepancies. Finish with compact forest footer and existing privacy links.

### New captures for all six selectors

The existing studio screenshots are examples only. Select new real states and provide readable desktop and phone crops from the actual UI with local fictional data.

| Selector | Decision to show |
| --- | --- |
| Baking | Baking Planner schedule showing two loads sharing an oven and the next time to act |
| Growing | Planting Scheduler showing when to sow for a named crop and intended harvest |
| Preserving | Preserved Foods batch detail showing product, lot, yield and useful batch notes |
| Flowers | Flower Studio populated bouquet with stem quantities and actual calculated cost if available |
| Livestock | Herd Tracker individual record showing parentage or dated care history |
| Making | Farm Apothecary batch with a real curing or readiness date if supported |

Inspect implemented capabilities first. Never invent data fields, generated scenes or mock UI. If a proposed result is unavailable, select the closest real outcome and report the difference. Provide all six pairs for review. Keep instructional details optional. Show the actual Spice Kitchen output in the baker story where supported.

**Directory grouping** · Production includes the seven specialized production tools. Planning includes Planting Scheduler, Permit & Grant Tracker, Calendar and Lists. Products & supplies includes Products & Pricing, Supply Manager, Inventory and Thermal Printer. Orders & daily work includes Orders, Sales, Customers, Market Prep Planner and Daily Operations. Render from the catalog. Test that each key appears once in the directory. Keep future unmapped tools visible.

**Checkpoint A** · Inspect desktop and mobile builds. Confirm all destinations exist, including cross-page anchors. Complete the pilot route in milestone two before presenting the preview. Do not release the intermediate state.

## 3. Milestone two | /for-bakers

**Opening** “Baking Planner” and “Your recipes. Your oven. Your bake day, planned.” Body “Six loaves are already promised. You want eighteen more for Saturday. Find out what ingredients you need, when to start mixing and how to get everything through one oven.” Actions “Try a live bake” and “See how it works” plus trial reassurance.

Move the existing three-recipe practice session directly below the opening. Start only on deliberate action. Prompt “What happens when your dough needs another five minutes?” Let visitors adjust the step and inspect the timeline. Verify behavior before promising schedule adjustments. Tighten desktop timer whitespace. Retain pause, resume, add time, complete, undo and restart. Keep this session isolated from the 24-loaf story, saves and authenticated behavior. Follow with a trial invitation.

Keep the storyboard and all three endings. Lead with outcomes and collapse secondary pantry, allergen, inventory, customer and paperwork detail. Preserve anchor and state restoration. Measure default 390px height before and after, aiming for 35 to 45 percent less scrolling on For Bakers where practical. Keep prices and all primary actions visible. Use the shared plan layout.

**Visible companion links above the first story step** “Also stocking your stand with jam or seasonings?” Link Preserved Foods and Spice Kitchen directly to their public previews. Repeat these options naturally at the shelf scene.

### The storyboard

Use the fictional bakery **Clover Lane** and one product called **Sesame Sourdough**. Plan Thursday, bake Friday, sell Saturday. Reuse one saved product ID and the unit “loaf” wherever matching is required. Start with zero finished stock in this worked example. Jamie has ordered two of the six promised loaves. Never count those two again.

| Heading and copy | Show on screen |
|---|---|
| **01 · Start with your recipe.** “Open your usual sesame sourdough and plan a run of 24.” | Saved recipe, flour, starter and sesame. Show a planned quantity change. The baker sets the quantity. |
| **02 · Check the pantry before you shop.** “See how much flour you’ll need and what’s already on the shelf.” | Linked pantry items, one low or short ingredient, actual calculated amounts. Resolve the shortage in the example before production. |
| **03 · Review the ingredients.** “Check the suggested allergens against the ingredients you use.” | Review wheat and sesame where applicable, subingredients and optional cross-contact warning. Show human review. Avoid regulatory or safety guarantees. |
| **04 · Make room in the oven.** “See Friday’s work in order, from the first task to the last batch.” | Timed tasks with start, end and equipment. Use actual schedule output. An optional second recipe may illustrate shared equipment if it stays separate from the loaf count. |
| **05 · Count what came out.** “Confirm the 24 loaves you baked and update the pantry.” | Review actual usage. Choose “Deduct pantry & add finished goods” and show the updated inventory. Preserve the deduction-only option in the screenshot. |
| **06 · Get Saturday’s orders ready.** “Where will people pick up their bread?” | Offer the three alternate endings below. Default to Farmstand. |
| **07 · Remember the regulars.** “Jamie wants the same two loaves next week. What did you set aside last time?” | Show linked customer order history and a manually set follow-up. Enter a sale separately. Avoid implying automatic messages or payment collection. |
| **08 · Looking at a bigger oven?** “Check the equipment grant you submitted and pull up the paperwork when you need it.” | Short optional section. Show a saved Submitted record, document and date. Show a permit renewal on Calendar. The business owner records the status. |

### Three endings to the same batch

Keep all options on the page and accessible without signup. Use native disclosure controls or accessible tabs with keyboard navigation and visible focus. The selected example changes only the illustrated story. Each example uses the same 24 loaves. Never combine the three outcomes in one stock ledger.

- **Home pickup** · “Six loaves have names on the bags. Eighteen are available.” Use Other and pickup notes in Orders if Home pickup remains unavailable. Show Jamie’s pickup details, balance and Ready status. A market screen is unnecessary here.
- **Farmstand** · “Set six behind the counter. Put eighteen on the shelf.” Show Farm pickup orders, the physical split and a midday count. Explain that the seller sets aside the six. Do not depict automatic stock reservation.
- **Farmers market** · “Pack six for pickup and eighteen for the table.” Show same-date Market pickup orders with matching saved product and unit. Use qualifying statuses. Show packed state. The pickup summary can span several markets for one date. Avoid promising location-specific totals.

**Directly after the selling example**, include a full-width scene showing the mixed shelf. Do not interrupt the recipe or allergen steps with promotions.

> **What goes on the shelf beside your bread?**
>
> The strawberry jam is yours, too. So is the cinnamon sugar. Plan your next batch of preserves or work out how much seasoning will fill the jars you have on hand.
>
> **Explore Preserved Foods** · **Explore Spice Kitchen** · **See every tool**

Follow the final story with **“Build your own combination.”** Illustrate Baking Planner + Orders as a two-tool starting point and Baking Planner + Preserved Foods + Spice Kitchen + Inventory as the four-tool farmstand example. Clearly identify the complete demonstration as spanning more than four tools. Close with **“Plan my first bake”** using the existing trial flow and a visible browse alternative. Show all seven production links and the same complete directory or an immediately accessible on-page expansion. No forced signup to browse.

## 4. Implementation details

- Inspect `src/App.jsx`, `src/components/LandingPage.jsx`, `src/components/landing.css`, `src/components/ToolPreview.jsx`, `src/catalog.mjs`, `src/lib/trialSummary.mjs`, `vite.config.js` and `vercel.json`. Reconcile any newer changes before editing. Scope styles to public pages. Reuse shared navigation, directory, signup dialog, pricing and footer across both pages.
- Preserve the signed-out homepage at /, the signed-in dashboard at / and the public landing page at /welcome. Use /welcome#tools and /welcome#pricing from cross-page navigation when needed for signed-in visitors. The existing /pricing module concerns product pricing. Do not send plan shoppers there.
- Add /for-bakers as a public route for both authentication states. Preserve all /welcome/<tool> routes and derive preview URLs from catalog paths. Pilot shortcuts include /welcome/preserved-foods and /welcome/spice-kitchen. Keep existing access guards. Provide a safe return to the baker story from either preview using normal browser history or an allowlisted internal return target. Support new-tab access and useful navigation on a direct visit.
- Preserve browser Back and Forward, scroll position and the selected story ending when returning from a preview. Use URL fragments, query parameters or route state as appropriate. Avoid storing business identity. Test cross-route scrolling after React mounts and when a section must open. Avoid duplicate element IDs or focus jumps.
- Vite currently emits index.html, workspace.html with noindex, tool-specific HTML and sitemap.xml. Extend that public generation to include for-bakers.html with page-specific canonical, description and social tags. Add a matching /for-bakers Vercel rewrite before the generic workspace fallback. Preserve authentication, API exclusions, redirects, tool HTML and private noindex behavior. Verify against the current configured canonical host, marketvendortoolkit.com. Keep one canonical homepage and avoid indexing story variants as separate pages.
- **Proposed home title** “Market Vendor Toolkit | Tools for Bakers, Farmers & Makers”. **Description** “Plan bake days, harvests and production batches. Manage pickup orders, farmstand stock and sales in one workspace.”
- **Proposed baker title** “Bake Day Planner for Cottage Bakers | Market Vendor Toolkit”. **Description** “Follow a sourdough batch from recipe and pantry checks to an oven schedule, finished loaves and Saturday pickups at home, a stand or the market.”
- Keep pricing, trial and plan entitlements consistent with the repository. Preserve password reset, signup and privacy controls. Avoid new dependencies unless needed. Do not modify Firebase data or rules, payment integrations, module logic, plan limits or account onboarding. New Home pickup support, automatic order-to-bake planning and location filters belong in separate future work.
- If consent-aware analytics already support these events, measure tour opens, other-tool clicks, trial starts and first saved bake plans using existing conventions. Otherwise provide an instrumentation proposal only. Never collect recipe details, customer information or grant data. Avoid new trackers.

## 5. Verification and handback

Run the repository’s documented checks and production build. Inspect emitted files and any already available preview responses. Record any test that cannot run and why. Use the existing test framework or lightweight checks for coverage of catalog keys, public metadata and route destinations. No live payments, emails or real customer records.

| Test | Passing result |
|---|---|
| Direct social link | Fresh request and refresh at /for-bakers succeed. Raw HTML contains the baker title and canonical, no workspace noindex. The sitemap lists it once. |
| Mixed farmstand | At 390 px, open /for-bakers, visit Preserved Foods, go back, visit Spice Kitchen, go back. Both routes work without signup. Returning restores the story. All tools remains reachable. |
| No market attendance | A home baker can finish the story from recipe to repeat pickup without selecting a market. |
| Catalog and plans | Each catalog item appears once in the full directory. All preview links resolve. Visitors see the distinction between two, four and full-workspace examples. |
| Account regression | Test signed out and signed in where available. Verify /, /welcome, a public tool, a protected route, signup, sign-in, reset, dashboard, privacy and dialog close. No entitlement change. |
| Layout and accessibility | Check 320, 390, 768 and 1440 px, 200% zoom, keyboard-only use, reduced motion and focus return. No clipped headings, tiny image text, trapped menus or horizontal page scroll. |
| Truth in demonstration | Quantities reconcile, each action is explicit and the grant status is manually maintained. No claim of guaranteed compliance, automatic reservation or an agency connection. |

**Return to Adam** with the preview URLs for both pages, branch and commit IDs, summary of changes, phone and desktop screenshots for both pages, verification results, any missing assets and outstanding decisions. Include a screenshot of the bread, jam and seasoning discovery section. Stop at preview. Future audience pages should follow the approved pilot only after review.

Include refreshed offline HTML files, new opening and full-page screenshots, all six selector states, pricing, before and after practice start, mobile disclosures, height measurements, test gaps and an independent ChatGPT review handoff. No push or deployment. No new photography.
