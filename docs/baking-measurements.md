# Baking Planner measurements

In Basic or Advanced, open Recipes and choose Fixed Weights for individual ingredient amounts. Baker’s Percentages keeps its percentage inputs. Use the unit beside each number to change how the amount is shown. In a new recipe, pick the unit first and enter the amount second. Decimal and fractional entries such as 0.5, 1/2, 1 1/2 and ¾ are supported. The finished weight is calculated and its display unit can be changed independently.

In the Phase 3 preview, Basic, Advanced and Custom weight fields show up to two decimal places without trailing zeros. For example, 315.4639175 g appears as 315.46 g. Small weights below 0.005 g can display as 0 g. Select mg to see more detail. Scaling, costs, pantry deductions and mode changes use the full value. Skipping a conversion in Custom also keeps the full amount.

Weights include mg, g, kg, oz and lb. Volume uses US customary cups, spoons, fluid ounces, pints, quarts and gallons plus metric mL and L. Each and dozen share one conversion. Pieces, cans, packages, sticks, bunches, cloves and a named custom unit can have their own weights. Fluid ounces measure volume.

For a missing conversion, weigh one unit of that ingredient and enter its weight in grams. Cancel leaves the original amount unchanged. For example, if your flour weighs 120 g per cup, 1½ cups contributes 180 g. Use Edit below the amount to change the factor while preserving the weight. Pantry conversions can seed new matching ingredient fields. Existing saved recipe conversions remain independent. Check supplier changes and update the conversion for the specific product.

Temperature, duration and altitude fields also have individual selectors. Production summaries continue to use the planner’s standard units. Save Changes persists preferences. No migration is needed. Older recipes open with their previous units. Pantry pulls and projected shortages use the same weights as the cost calculation.

## Maintenance

The shared measurements module handles parsing, unit families, conversions and display precision. Baking calculations work with grams, Fahrenheit, minutes and feet. Only display values are rounded. Recipe fields carry measures, ingredient rows carry measure, and pantry entries retain their legacy storage units. Keep these properties when copying or normalizing records. Explicit zero edits override legacy percentage fallbacks.

Run `node --test tests/measurements.test.mjs`. Check both modes with sample data, changing one field at a time. Confirm conversion cancellation, mixed weights and counts, scaling, costing, inventory alerts, schedule and saved preferences. Use a disposable account for cloud persistence checks.

## Completing a bake

Open Production Sheet → Complete Production. Enter actual finished counts first. Review grams used per tracked pantry item. Adjust for waste or yield differences. Enter zero for a skipped deduction. Changing output quantities recalculates usage and clears edits. Review amounts exclude planning buffers. A linked pantry ID takes precedence, otherwise a unique matching name is required. Untracked, missing and ambiguous matches are listed and skipped. Insufficient stock blocks confirmation until corrected.

Both save actions commit pending planner changes, log the bake and deduct pantry stock. The second also adds finished products to Inventory. These writes share one Firestore transaction. Stale revisions require reloading. An identical date and planned recipe quantities require explicit confirmation of a separate bake.

Open Production & pantry history under Production Sheet or Pantry for the last 75 entries. Restore pantry adds back the recorded usage once, preserving later restocks. It retains the bake record and leaves finished goods unchanged. Deleted pantry items must be recovered before restoration. Sample mode uses browser memory only.
