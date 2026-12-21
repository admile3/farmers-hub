# Interface design standards

[Project context](PROJECT_CONTEXT.md) · [Brand guidelines](BRAND_GUIDELINES.md)

## Make the next action obvious

- Use the existing warm cream background, forest green actions, serif headings and simple body type. Give labels and values their own space. Check both Compact and Comfortable settings.
- Keep primary save actions near the upper right and within reach while scrolling. Use an enabled state and a visible color change when there are pending changes.
- Keep lists compact even with one item. Use Recent Activity as a reference for dashboard rows. Make supplier headings visually distinct from purchases.
- Let users inspect records and follow supplier links without entering edit mode. Confirm routine actions with a short toast that preserves scroll position.
- Pair small checkboxes with clickable labels. Show actual tag previews and offer a single test print before a batch.

## Teach by doing

Guide users through a real first task. Let them choose their own product, units and workflow. Name the control explicitly, for example “Select the ‘Needs pricing’ button to find incomplete products.”

Follow the user into the editor, move the highlight to the next field and check off completed actions. Test conditional controls, such as the quantity field that appears after recipe selection. Keep guidance resumable. In Baking Planner, establish Basic or Advanced mode before teaching recipe steps.

## Review before release

Check narrow phones and desktop layouts, keyboard navigation, long labels, empty lists and populated records. Verify that overlays leave the requested field usable. Test signed-out, expired, subscribed and admin views when changing access or account UI.
