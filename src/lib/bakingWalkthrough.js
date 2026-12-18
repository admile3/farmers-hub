export const bakingGuide = {
  id: "bakingGuide",
  title: "Baking Planner",
  tour: ["pantry", "library", "name", "formula", "cost", "scale", "starter", "feed", "sheet", "schedule", "save", "finish"],
  tasks: [
    ["Add an ingredient", "pantry", "save"],
    ["Create a recipe", "library", "name", "formula", "cost", "save"],
    ["Understand hydration", "formula"],
    ["Check the cost per loaf", "cost", "pantry"],
    ["Scale a bake", "scale", "save"],
    ["Calculate starter needs", "scale", "starter", "feed"],
    ["Plan oven time", "scale", "schedule"],
    ["Print a production sheet", "sheet"],
    ["Move finished goods into inventory", "finish"]
  ],
  steps: {
    pantry: {
      view: "pantry", title: "Price your first ingredient",
      text: "Enter an ingredient, package size, unit and price. For example, enter Bread Flour, 5 lb and $6. Choose Add to Pantry.",
      success: "Ingredient added to your draft."
    },
    library: {
      view: "recipes", title: "Choose a recipe",
      text: "Select New Recipe to start a formula, or pick one from the library. Use Duplicate in the editor if you want to experiment with an existing recipe.",
      success: "Recipe selected. Next, check its name and yield."
    },
    name: {
      view: "recipes", title: "Name your product",
      text: "Replace New Recipe with a name you’ll recognize. Set the unit label and pre-bake weight for one item. Use the weight of one loaf, not the whole batch.",
      success: "Your recipe has a name."
    },
    formula: {
      view: "recipes", title: "Set the water amount",
      text: "In percentage mode, flour is 100%. For 700 g of water per 1,000 g of flour, enter 70 for Base Hydration. In Fixed Weights mode, enter the actual water weight instead. Review the flour mix and salt below."
    },
    cost: {
      view: "recipes", title: "Check the cost per unit",
      text: "Compare matched ingredients with the total. A missing pantry match can make the estimate too low. Check names and package prices before using this ingredient cost to set your selling price."
    },
    scale: {
      view: "planner", title: "Scale your bake",
      text: "Select a recipe, then set its quantity. Try 24 loaves or adjust an existing quantity. Add another recipe to share the same bake day. This changes the plan without rewriting the formula.",
      success: "Quantity updated. The planner recalculated your batch."
    },
    starter: {
      view: "starter", title: "Plan the starter feed",
      text: "Check your starter hydration, feeding ratio and buffer. A 1:2:2 feed uses one part mature starter, two parts flour and two parts water by weight."
    },
    feed: {
      view: "starter", title: "Read your build amounts",
      text: "Check the mature starter needed including the buffer, then the flour, water and seed quantities. Zero totals? Use a recipe with starter and a positive quantity in Bake Plan."
    },
    sheet: {
      view: "sheet", title: "Prepare the production sheet",
      text: "Set the bake date, then review the ingredient pull list and inventory alerts below. Choose Print when you’re ready for a paper copy or PDF."
    },
    schedule: {
      view: "sheet", title: "Check your oven schedule",
      text: "Follow the timeline through mixing, proofing, baking and cooling. If the last batch finishes too late, check the start time, oven capacity and recipe timing before changing quantities."
    },
    save: {
      view: "planner", title: "Save your work",
      text: "Choose Save Changes to keep your pantry, recipes and plan together. The cloud status confirms a successful save. Pausing this tour only remembers your place.",
      success: "Planner saved to your account."
    },
    finish: {
      view: "sheet", title: "Record a finished bake",
      text: "Only do this after baking. Choose Complete Production, verify actual quantities, then Save and Add to Inventory. Save Completion Log records the bake without adding stock. Skip this step when practicing.",
      success: "Production saved."
    }
  }
};

export function bakingStep(id, { recipe, hasRecipes, hasUnits, preview, unmatched, weights }) {
  const step = bakingGuide.steps[id];
  if (preview && id === "pantry") return { ...step, text: step.text + " Changes in this sample are temporary." };
  if (["name", "formula", "cost"].includes(id) && !recipe)
    return { ...step, target: "library", text: "Choose a recipe or select New Recipe in the library first. This step will follow you into the editor." };
  if (id === "scale" && !hasRecipes)
    return { ...step, view: "recipes", target: "library", text: "Choose New Recipe first. We’ll open Bake Plan once you’ve created a recipe." };
  if (id === "formula" && weights)
    return { ...step, text: "You’re using Fixed Weights. Enter water in grams. For example, 350 g of water with 500 g of flour gives 70% hydration. Check the flour amounts and salt below." };
  if (id === "cost" && unmatched.length)
    return { ...step, text: "Check these missing pantry matches before pricing this recipe. " + unmatched.slice(0, 4).join(", ") + ". The estimate only includes matched costs." };
  if (preview && ["save", "finish", "sheet"].includes(id))
    return { ...step, text: {save:"This sample resets when you leave. In your workspace Save Changes keeps recipes, pantry items and plans together.",finish:"In your workspace Complete Production lets you check actual quantities and add finished goods to Inventory. This demo cannot change stock.",sheet:"Review the date and ingredient pull list. Printing is available in your own workspace."}[id] };
  if (!hasUnits && ["sheet", "finish", "schedule", "feed"].includes(id))
    return { ...step, text: "Set a positive recipe quantity in Bake Plan to populate the sheet and calculations. " + step.text };
  return step;
}
