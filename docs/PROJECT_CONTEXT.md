# Market Vendor Toolkit

Start here when opening a new chat. Use [design standards](DESIGN_STANDARDS.md) for interface work, [brand guidelines](BRAND_GUIDELINES.md) for marketing, the [roadmap](ROADMAP.md) for open questions and the [changelog](CHANGELOG.md) for shipped or preview changes. Check the current branch and deployment before describing a feature as live.

## Working on the app

- [Repository](https://github.com/admile3/farmers-hub) • [Production](https://vendortoolkit.armifarms.com) • [Preview](https://farmers-hub-git-market-vendor-toolkit-ui-admile3s-projects.vercel.app)
- Develop on `market-vendor-toolkit-ui`. Review the preview before promoting approved changes to `main`. Compare branch tips and check Vercel because a Git commit alone does not confirm a successful deployment.
- React and Vite power the interface. Start with [App.jsx](../src/App.jsx) for navigation, access and the module catalog. Individual tools live in [modules](../src/modules). Server endpoints live in [api](../api).
- For plan changes, compare the pricing page with [checkout](../api/create-checkout-session.js) and [Stripe webhooks](../api/stripe-webhook.js). For support, follow [AccountSupport.jsx](../src/components/AccountSupport.jsx) through [support.js](../api/support.js).
- Update the relevant document alongside product changes. Keep customer records, private correspondence and credentials out of these notes.

## Product decisions

Help independent vendors organize daily work and market days. The 15-day trial includes all 20 tools. Basic is $5/month for any 2 modules, Growth $10/month for any 4, Pro $15/month for all. Supply Manager counts normally. Keep entitlements and administrative privileges server-controlled. Expired accounts should still reach settings and support. Let users explore unowned modules with safe previews.

Firebase project farmers-hub2026. Store business records in Firebase, never in browser storage. Use account-scoped permissions. Check deployed rules before assuming protection. Firebase Admin configuration was enabled in Vercel Production and Preview. Preview may share backend data with production. Keep secrets out of chat and Git. Check Stripe checkout, webhook and app limits together when changing plans.

## The 20 modules

- Market day — Sales (manual entry and optional Square reporting, no Square checkout), Orders (including pickups), Market Prep Planner (quantities and packing), Daily Operations (recurring tasks), Customers (contacts).
- Products and stock — Products & Pricing (batch costs and margins), Inventory (stock levels), Thermal Printer (preview and single test label, physical MUNBYN testing still unconfirmed), Supply Manager (supply library, printable scan tags, supplier-grouped reorders and receiving).
- Planning — Calendar, Lists, Permit & Grant Tracker (deadlines and inline document viewing), Planting Scheduler.
- Production — Baking Planner (basic/advanced, inclusions, timing and scaling), Spice Kitchen (parts and batch scaling), Preserved Foods, Farm Apothecary, Flower Studio, Butcher Board and Herd Tracker.

## Customer support

Account settings include profile, business preferences, ZIP/postal code, measurements, currency, workspace spacing, backups, billing and support. Contact Us, Report a Bug and Suggest a Feature use in-app forms. Support replies go to account conversations and notifications. Use marketvendortoolkit@gmail.com for support.
