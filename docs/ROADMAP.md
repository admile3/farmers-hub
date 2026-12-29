# Open work and decisions

[Project context](PROJECT_CONTEXT.md) · [Change history](CHANGELOG.md)

These are follow-ups from the original project discussion. No dates or release commitments have been set.

## Release status

Phases 1–5 are in production. Current FDA guidance, physical printing and live persistence checks remain outstanding for [allergen review](allergens.md). [Vendor Essentials](vendor-essentials.md) shipped at e79491cb. Verify current Amazon Associates and FTC requirements, review starter guides and test live admin and member permissions on production.

## Users verification

- [ ] Verify **Business overview → Users** with a disposable account. Confirm access, dates and both sides of a direct conversation. Preview messages stay in preview. Tester changes can affect real accounts.

## Next release check

- [ ] Confirm the support reminder on preview with a regular account. Dismiss it, navigate between modules and verify the personal unread badge remains. A reload can show the reminder again.
- [ ] Open the thread and check that its unread indicators clear while unrelated announcements remain unread. Verify multiple unread requests, phone layout and expired-trial access.
- [ ] If approved for release, compare the preview branch against main, promote the reviewed changes and check the production deployment. Update the changelog.

## Hardware and marketing

- [ ] Test MUNBYN models with one physical label each before batch printing. Record model, browser, operating system, connection type, label dimensions and scan result. A Bluetooth attempt cannot establish USB compatibility.
- [ ] Review pronunciation, pacing and phone readability of the first social video before adopting its narrator for a series.
- [ ] Verify Google sign-in, Stripe returns, Stripe webhook delivery and Square OAuth on marketvendortoolkit.com before redirecting the old host.

Move completed work to the changelog with a commit reference. Track proposed ideas separately from approved changes.
