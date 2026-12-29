# Tester access

Have the tester register and sign in once. In Business overview, open **Users**, search by name or email, expand the account and choose **Tester** under Access. Verify the address and billing status before choosing Grant tester access. An existing subscription continues billing until separately changed in Stripe. No card is required to become a tester.

Use Account filter → Testers → open the account → Standard → Revoke tester access to end the grant. The original subscription or remaining trial applies. Expired accounts retain saved work and access to account settings. No grant expires automatically.

The authenticated business endpoint verifies administrator status before lookup and in the same Firestore transaction as each change. The protected account profile holds testerGrant. The server writes an audit entry in testerEvents. Clients cannot grant access through profile edits. Grants confer no support staff or admin rights. Online clients listen for changes. The existing owner-only rules for personal records remain unchanged.

Customer summaries exclude current testers. Stripe billing events, historical snapshots and prior analytics remain intact. Preview can use live Firebase. Use the local emulator for disposable tests.

Run the Firestore emulator on loopback port 8794 with firestore.rules, then run
`node tests/emulator/account.mjs` and
`FIRESTORE_EMULATOR_HOST=127.0.0.1:8794 node tests/emulator/testers.mjs`.
Run `node --test tests/*.test.mjs` for regression coverage.

## Direct messages

Select the envelope beside an enabled member, even when the account is collapsed. Use **New message** or select a previous conversation to read and reply in the popup. Verify the address before sending. The member receives an in-app support thread with an unread indicator. Support administrators can read the thread and respond from the support inbox. This does not send email. New preview conversations stay in previewDirectMessages, separate from production supportRequests. Existing support requests are still shared. Dates display in Eastern time. Tester access leaves Stripe plans and administrator permissions unchanged.
