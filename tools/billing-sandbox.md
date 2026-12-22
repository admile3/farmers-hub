# Billing sandbox

Run from a clean local checkout with Node 24.5 or newer, project dependencies and a dedicated Firestore emulator on 127.0.0.1 port 8795 for demo-mvt-billing. Never deploy these tools as routes.

Run `node --experimental-test-module-mocks tools/billing-sandbox.mjs` to exercise fixture billing against the emulator. Run `bash tools/run-billing-sandbox.sh` for Stripe. Use the Default sandbox secret only in the hidden terminal prompt. No .env file is needed. The runner checks the account and prices before writing to Stripe.

The connected run creates a dedicated test portal configuration, a Checkout session and test portal sessions. A separate synthetic customer on a test clock runs through subscription changes using the Stripe API. Cleanup removes the test clock and its associated test customer. Catalog products and the reusable sandbox portal configuration remain. The emulator stores only disposable test records.

Both modes substitute a test identity, call the application's billing handlers, and locally sign simulated webhook deliveries. The production flag is simulated within the child process after checking preview restrictions. Hosted form completion, actual Stripe webhook delivery and production credentials are outside this check.
