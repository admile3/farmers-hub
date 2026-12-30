# Selected development history

[Project context](PROJECT_CONTEXT.md) · [Open work](ROADMAP.md)

This is a branch snapshot at the first documentation update. Confirm live deployments in Vercel.

## Preview · Bake Day planner

- Replaced the phase-by-phase production schedule with Bake Day in Baking Planner. It works back from a ready time (or forward from a start time), protects rise times, avoids double booking the baker, mixer and oven, and plans around sleep, fridge rises, oven warm-up and packing. See [Bake Day](bake-day.md).
- A bake in progress reopens after a refresh or on another device and shows its save status. The public sample says that it resets.
- Kept the five Baking Planner buttons on one row at every width, replaced the combined dough total with the planned start time, and added Pause plus start and end times to the countdown.
- Added a countdown for each step, with a slow red and green pulse at zero, extra time buttons and optional sound. Dividing steps show the count and weight per piece. Starting well before (or after) the planned time asks whether to start now or keep the plan.
- Every mixer batch now gets its own time. Previously a dough split into several batches was scheduled for one.
- Start bake day opens a live checklist that moves later steps when the baker is early or late. Calendar shows when to start and when the bake is ready.

## Preview · Support

- Business Overview separates conversations that need your reply from those waiting on a user, in progress or resolved. Both inboxes prioritize replies owed by the viewer and distinguish unread messages. Existing thread data is unchanged.

## Production · Business overview
- Moved conversations into an envelope popup on each eligible user row. Kept signup and trial end dates and removed the duplicate trial start field.

- Added a searchable Users section with account dates, plan, tester controls and admin-initiated conversations in Support. Preview conversations use a separate collection.

## Production · Phase 5 (e79491cb)
- Renamed the admin action to **Add product or guide** and clarified the guide title field.

- Added [Vendor Essentials](vendor-essentials.md) with buying guides, catalog filters, disclosure controls, moderated community suggestions and admin-managed categories and products.

## Production · Phase 4 (dd5494cb)

- Saving a linked ingredient review in a recipe shares it with other recipes using that pantry item. Cross-contact and final verification remain separate.

- Linked recipe ingredients follow pantry renames across all three builders. Missing links have a Reconnect Ingredient selector in label review.
- Extended recipe badges, pantry declarations, cross-contact review and PNG export to Spice Kitchen and Preserved Foods. Counted foods use label-only weights.
- Added Recipe Library allergen and gluten badges, separate review and cross-contact indicators, and fixed checkbox focus styling.

- Condensed the label review, suggested sources for common ingredients, sorted combined weights automatically and added optional cross-contact selections.

- Added pantry and recipe allergen review, separate cross-contact warnings and confirmed ingredient panel PNG export. See [review instructions and release checks](allergens.md). Regulatory review is open.

## Production · Phase 3 (b4ea5f90)

- Released the Custom Modular Recipe Builder with reusable steps and templates.

- Switching back to percentages now displays salt as 2% when the calculation returns 1.9999999999999998%. Recipe math retains full precision.
- Basic, Advanced and Custom weight fields now show at most two decimal places. Skipping a conversion keeps the unrounded quantity.
- Updated homepage wording, search title, description and Open Graph metadata for makers, bakers and growers.

## Domain migration

Both new hosts serve the app. Preview code supports Google callbacks on the apex, www and legacy hosts and defaults Stripe returns to the apex. Production SITE_URL overrides the fallback. Coordinate SQUARE_REDIRECT_URL with the Square developer console before switching.

## Preview only at handoff

- `a468b020` added an unread count to My Support Requests, put unread personal requests first and added a dismissible workspace reminder. The bell remains. Opening one update goes straight to its conversation. Dismissal lasts for the page session and does not mark a thread read. The build, 66 automated tests and local customer and admin flow passed.

## Included in main through 777e6e31

- `ddd95283` improved signed-out settings and checked service access before announcement review.
- `b6e425bd` introduced private support conversations, notifications and announcements. Later work clarified the intended audience and service errors.
- `f3ac5733` moved support submissions into the application and kept pending account saves within reach.
- `ec892fe3` added Supply Manager to the landing page and introduced its guided preview.
- `953af5dd` and `961ee988` added supply details, supplier links, selectable tag previews and confirmations that preserve list position.
- `6d5ae243` separated Supply Manager from Daily Operations while retaining Firebase reorder records.
- `8fa6191d`, `f2cd276e` and `467d223c` introduced interactive guides, expanded coverage and improved the first product workflow.

## Search and sharing preview

The build generates metadata for the homepage and all public module tours from src/catalog.mjs. Check sitemap.xml, robots.txt and share.jpg after rollout. Redirects preserve paths on www and the previous vendor domain, excluding API and Firebase callbacks. Analytics remains off pending consent and Google setup.
