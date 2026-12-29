# Vendor Essentials · Phase 5 preview

Open **Vendor Essentials** from the signed-in sidebar or visit `/vendor-essentials`. This account resource is separate from the 20 tools and does not consume a subscription slot.

## Vendor workflow
 Each category appears once with its matching products and guides. Admins can use **Add product or guide** inside a category to preselect it. The optional photo field accepts a direct HTTPS link to an image you have permission to display. Visitors load it from that host. Amazon prices and reviews are linked from the listing and are not imported.

Search names and descriptions, filter by category or source and select **Suggest a product** to submit a recommendation. Explain how you use it, add a direct HTTPS link if helpful and disclose any relationship with the seller. Submissions wait for admin review. Avoid including personal information.

## Admin workflow

- Use **Add product or guide** to publish a buying guide or recommendation. **Buying guide** is selected by default. Enter the guide title, choose a category, add your advice and select **Save & publish**. Six starter guides appear until the first catalog edit. Model examples are for comparison. Check current models, compatibility, safety notices and availability before release. Never mark an item personally tested without firsthand experience.
- Use **Review** to edit pending text, verify destinations and disclosures and approve or decline each suggestion. Only admins can read the queue. The next pending items load as the first 100 are processed. Approval keeps community attribution. The public card excludes the submitter ID.
- Use **Categories** to add or rename categories. Renaming moves their cards. Reassign cards before removing a category. If a pending suggestion references an old category, select its replacement during review.
- Use **Edit** or **Remove** on a card. Changes persist in Firestore without redeployment. Other viewers see updates on reload. A conflicting edit requires refreshing the catalog.
- When adding, editing or approving a direct US Amazon product, check the link preview. The app adds `marketvendort-20` to supported untagged product URLs and enables disclosure. Existing tags stay intact. Check that they belong to you. Short links do not get tagged automatically. For other affiliate products, verify the final URL and select **Affiliate link**. Add any other material connection in the disclosure field. Verify the visible commission statement and destination before publication. Avoid shortened links, copied reviews, unlicensed imagery, prices or claims about discounts.

## Storage and checks

Authenticated requests use the essentials area of the existing support API. Server-side account status controls admin access. The preview catalog and submissions use `previewEssentials/catalog`. Production uses `vendorEssentials/catalog`. Publishing a build does not copy preview content into production. Use a disposable account to verify both roles before release. Offline starter guides are read-only.

The workspace could not reach the [Amazon Associates agreement](https://affiliate-program.amazon.com/help/operating/agreement) or the [FTC disclosure guidance](https://www.ftc.gov/business-guidance/resources/disclosures-101-social-media-influencers). Before enabling affiliate links, verify current terms, eligible properties and placement, required identification, material connections, link formats and any applicable program policies. Disclosure text is a starting point, not verification of compliance.

## Optional US Amazon listing data

Leave the integration off until Amazon approves the account and grants product data access. Verify current licensing, review display permissions and API fields before enabling. For US v3.1 credentials only, set server variables `AMAZON_CREATORS_ID` and `AMAZON_CREATORS_SECRET` in Vercel Preview and set `AMAZON_CREATORS_ENABLED=true`. Never use a VITE prefix. Redeploy and verify a tagged direct listing before any production rollout. Disable by removing the flag and redeploying.

The catalog fetches one batch of up to ten uncached ASINs per read. Additional products populate on subsequent reads. Responses stay in server memory for 15 minutes. Admin photos take priority. Missing ratings and US featured offer prices are omitted. Reload for fresh results. A failed lookup leaves the normal Amazon link available. The URL preview and affiliate tagging work without API credentials.
