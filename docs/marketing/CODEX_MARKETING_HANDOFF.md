# Market Vendor Toolkit | Public website implementation brief

**Pilot release for review · 30 December 2026**  
Repository [admile3/farmers-hub](https://github.com/admile3/farmers-hub) · Base branch `market-vendor-toolkit-ui` · React, React Router, Vite, Vercel

## Assignment for Codex

Implement the public homepage and one complete **For Bakers** page in a reviewable preview. Start from the latest development branch above, follow repository instructions and respect existing work. Check the current source before editing. Work on an isolated task branch based on that branch if the environment requires one. Keep the two milestones in separate commits. Complete both in the same task, then stop for owner review before expanding to other audiences or promoting to main. No production deployment, merge, billing changes or public announcements.

**The acceptance scenario** is a farmstand that earns 80% of sales from bread and the rest from jam and seasonings. Someone arriving directly on the baker page must be able to explore preserves and spice blending immediately, return to the same spot and choose tools across all three crafts. They can browse everything without signing up. Their first click never determines account settings, permissions, selected modules or plan.

## 1. Creative direction

Aim for the feel of a working producer’s recipe book. Give one real product and one useful decision the most space. Lead with a legible capture of the actual app showing that decision. Photography is optional and requires Adam’s approval.

- Keep the sprout and full wordmark. Retain the site's warm paper (#FFFDF7) and forest ink (#183A2C). Use a deeper green for primary buttons, quiet rules and a restrained wheat accent for decorative details. Keep small text dark on light backgrounds.
- Use a characterful serif for headlines and a simple sans for controls and body text. Prefer available project fonts, with Georgia and system sans fallbacks. Proposed desktop headline 56–72 px, phone 36–44 px. Body 17–19 px, line height around 1.55, copy width up to 65 characters.
- Use a centered 1200 px maximum content width with flexible gutters. Start with a 5:7 text-to-image split. Space major sections by 72–96 px on desktop and 40–56 px on phones. Let photos, captions, section numbers and thin rules establish hierarchy. Save bordered boxes for controls and comparisons.
- No floating metric badges, repeated pill headings, decorative gradients, auto-rotating slides or generic icon tiles. Use a single quiet transition on disclosure and image enlargement. Honor reduced motion. Never require scroll animation to reveal copy.
- At small widths use a single column, short headline, primary action and a meaningful image crop. Keep the route to all tools visible outside the collapsed menu, labeled “All tools” if needed. Use an unobtrusive compact header. Keep focused elements and anchor targets clear of it.

### Asset plan

Follow the marketing visuals rules in AGENTS.md. Do not generate imagery in Codex, even for review. Exclude the generated loaf and farmstand scenes. Capture the actual app using local fictional data. Report any desired photography separately with subject, placement, dimensions, aspect ratio and phone crop. Continue without it.

| Placement | App capture or approved asset | Detail that must remain readable |
|---|---|---|
| Home lead | Actual Friday schedule in Baking Planner | Task times and shared oven use |
| Home proof | Actual Preserved Foods and Spice Kitchen previews linked from the farmstand story | Each tool and its purpose at phone width |
| Baker lead | Actual Baking Planner recipe scaled for the 24-loaf example | Yield and ingredient quantities |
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

1. **Headline** “Built for what you make.”  
   **Body** “Plan a bake day, grow for a harvest date or turn a batch of seasoning into jars ready for the shelf. Market Vendor Toolkit brings that work together with orders, stock and sales, wherever you sell.”  
   **Actions** “Explore by business” links to the audience index. “Start free trial” reuses the signup flow. Keep current verified trial terms nearby.
2. **“What are you making this week?”** Show all seven craft choices above in a compact editorial index. Feature bread, jam and seasoning together. Use visible text links with short explanations. Permit simultaneous exploration. No questionnaire or required selection.
3. **“Six promised. Eighteen for the shelf.”** Show a timed baking schedule. “See how one baker plans Friday’s work for a Saturday farmstand.” Link “Follow the bake” to /for-bakers. Keep a direct route beside it to another example, such as “Plan a harvest.”
4. **“Where do your customers find you?”** Use the five selling situations above. Include front-door pickup and a roadside stand prominently. Retain the useful parts of the existing supply, inventory, orders and sales tour here or in the directory. Avoid a second long sequence of unrelated screenshots.
5. **“Explore all tools.”** Show the entire live catalog, grouped by work. Use four compact lists, with links visible by default. Preserve #tools, #tour and #pricing for existing links. Include Permit & Grant Tracker as a visible item. Keep visitors one click away from any tool preview.
6. **“Choose the tools you’ll use.”** “A farmstand might use Baking Planner, Preserved Foods, Spice Kitchen and Inventory. A livestock farm might start with Herd Tracker and Butcher Board. Pick the combination that suits your business.” Render actual plan names, prices and limits from current data. Label these examples as choices. Reuse verified trial copy and the existing signup action.
7. **Footer** · Discover other businesses, all tools, pricing, privacy and cookies, back to top. Preserve existing account and privacy behavior.

**Directory grouping** · Production includes the seven specialized production tools. Planning includes Planting Scheduler, Permit & Grant Tracker, Calendar and Lists. Products & supplies includes Products & Pricing, Supply Manager, Inventory and Thermal Printer. Orders & daily work includes Orders, Sales, Customers, Market Prep Planner and Daily Operations. Render from the catalog. Test that each key appears once in the directory. Keep future unmapped tools visible.

**Checkpoint A** · Inspect desktop and mobile builds. Confirm all destinations exist, including cross-page anchors. Complete the pilot route in milestone two before presenting the preview. Do not release the intermediate state.

## 3. Milestone two | /for-bakers

**Opening image and headline** “Friday’s bake starts with one loaf.”  
**Body** “Six sesame loaves are spoken for. You’d like eighteen more for Saturday. Do you have enough flour, and when does the first batch need the oven?”  
**Actions** “See the bake plan” scrolls to the first step. “Explore all tools” opens the full directory.  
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

Run the repository’s documented checks and production build. Inspect emitted files and deployed preview responses. Record any test that cannot run and why. Use the existing test framework or lightweight checks for coverage of catalog keys, public metadata and route destinations. No live payments, emails or real customer records.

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
