# Custom recipes

In Baking Planner, open Recipes and choose **Custom recipe**. Basic and Advanced recipes stay in the same library. A custom recipe uses fixed amounts for one batch. Enter how many pieces the batch makes and give them a unit label.

1. Choose **Add step** and select Ingredients. Choose a pantry item and enter a batch amount. Use the unit selector for fractions, volume or counts. Enter the weight per unit or skip conversion. Skipping keeps the number in the newly selected unit (5 becomes 5 tbsp). It scales on the production sheet but is excluded from weight, cost and stock until you add a conversion. Manual names need a unique exact pantry match for costing and stock. Check missing prices before relying on a partial cost.
2. Add more ingredient groups, notes or timed steps as needed. Insert before the first step or after any step. Drag a heading, or use its up and down buttons. Copying an ingredient group also adds its quantities to the totals.
3. Check List this recipe in the Product Directory to list the recipe. Set oven capacity in your first Baking step. Mixing uses the planner mixer settings. Oven capacity defaults to the batch yield. Timers appear on the production schedule and do not sound alarms.
4. Expand **Save as a reusable template**, name it and choose **Save template**. Use **Save Changes** to persist the draft. My templates creates independent copies. Editing or deleting a template does not update existing recipes. The public demo resets when you leave.
5. Add the recipe to Bake Plan. The initial quantity is one batch. Adjust the number of pieces to scale the ingredients and cost. Review the Production Sheet for sequence and equipment timing. Standard recipes reserve equipment first. Above 100 loads a repeated step shows one combined duration. Review tracked stock when recording the bake.

## Verification

Run `node --test tests/*.test.mjs`. Check a 12-cookie recipe using 1½ cups of flour at 120 grams per cup. At 24 cookies the plan should use 360 grams. Add another 20 grams per batch from the same pantry item and verify a single 400-gram deduction in the review. Save, reload and create a copy from a template to verify quantities and units.
