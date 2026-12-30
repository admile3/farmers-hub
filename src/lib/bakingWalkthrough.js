const addIngredient = "For blueberries already in your pantry, choose the “Add Pantry Ingredient” button and select Blueberries in the new row. Otherwise use Quick Add, enter the name, package size, unit and cost, then choose the “Add to Pantry and Recipe” button.";
const timingSteps = ["mix", "folds", "proof", "bake"];
const recipeSteps = ["name", "formula", "extras", ...timingSteps, "cost"];

export const bakingGuide = {
  id: "bakingGuide",
  title: "Baking Planner",
  tour: ["pantry", "library", ...recipeSteps, "scale", "starter", "feed", "sheet", "schedule", "save", "finish"],
  tasks: [
    ["Add an ingredient", "pantry", "save"],
    ["Create a recipe", "library", ...recipeSteps, "save"],
    ["Add blueberries or other ingredients", "library", "extras", "save"],
    ["Set process timing", "library", ...timingSteps, "save"],
    ["Understand hydration", "formula"],
    ["Check the cost per loaf", "cost", "pantry"],
    ["Scale a bake", "scale", "save"],
    ["Calculate starter needs", "scale", "starter", "feed"],
    ["Plan your bake day", "scale", "schedule", "save"],
    ["Print a production sheet", "sheet"],
    ["Move finished goods into inventory", "finish"]
  ],
  steps: {
    pantry: {
      view: "pantry", title: "Price your first ingredient",
      text: "Enter an ingredient, package size, unit and price. For example, enter Bread Flour, 5 lb and $6. Choose the “Add to Pantry” button.",
      success: "Ingredient added to your draft."
    },
    library: {
      view: "recipes", title: "Choose a recipe",
      text: "Select the “New Recipe” button to start a formula, or pick one from the library. Use Duplicate in the editor if you want to experiment with an existing recipe.",
      success: "Recipe selected. Next, check its name and yield."
    },
    name: {
      view: "recipes", title: "Name your product",
      text: "Replace New Recipe with a name you’ll recognize. Set the unit label and pre-bake weight for one item. Use the weight of one loaf, not the whole batch.",
      success: "Name entered. Check the unit label and pre-bake weight before continuing."
    },
    formula: {
      view: "recipes", title: "Set the water amount",
      text: "In percentage mode, flour is 100%. For 700 g of water per 1,000 g of flour, enter 70 for Base Hydration. In Fixed Weights mode, enter the actual water weight instead."
    },
    extras: {
      view: "recipes", title: "Added Ingredients", target: "extras",
      text: addIngredient + " Set Percent to 10 for 50 g per 500 g flour, or Weight to 50 g per loaf in Fixed Weights."
    },
    mix: {
      view: "recipes", target: "timing", title: "Process Timing · Rest and mix",
      text: "Enter the initial rest in Autolyse / Rest. Use 0 if you skip it. Set Mix to your mixing time and Bulk to the length of bulk fermentation. For example, enter 240 minutes for a four-hour bulk that includes your folds."
    },
    folds: {
      view: "recipes", target: "timing", title: "Schedule stretch and folds",
      text: "For three sets of stretch and folds every 30 minutes, enter 3 for Fold Count and 30 for Fold Interval. That targets minutes 30, 60 and 90 from the start of bulk. Fold Duration is the time each set takes, for example 2 minutes. Use a count of 0 to skip folds."
    },
    proof: {
      view: "recipes", target: "timing", title: "Shape, rest and proof",
      text: "Enter the minutes for Divide / Pre-shape. Bench Rest is the pause before Final Shape, for example 20 minutes. Enter shaping time separately, then set Final Proof to the rest after shaping and before baking."
    },
    bake: {
      view: "recipes", target: "timing", title: "Set baking and cooling times",
      text: "Enter Bake Temp in °F and Bake Time in minutes. For example, if your recipe calls for 35 minutes at 425°F, enter 425 and 35. Set Cool Time to the minutes you need before packaging so the schedule includes that wait."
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
      text: "Set the bake date, then review the ingredient pull list and inventory alerts below. Choose the “Print” button when you’re ready for a paper copy or PDF."
    },
    schedule: {
      view: "day", title: "Plan your bake day",
      text: "Set when everything must be ready and the hours you sleep. The planner works back to when each dough starts. On the day, choose the “Start bake day” button for a countdown on each step."
    },
    save: {
      view: "planner", title: "Save your work",
      text: "Choose the “Save Changes” button to keep your pantry, recipes and plan together. The cloud status confirms a successful save. Pausing this tour only remembers your place.",
      success: "Planner saved to your account."
    },
    finish: {
      view: "sheet", title: "Record a finished bake",
      text: "Only do this after baking. Choose the “Complete Production” button, verify actual quantities and pantry deductions. Choose whether to add finished goods to Inventory. Skip this step when practicing.",
      success: "Production saved."
    }
  }
};

const advancedSteps = {
  method: {
    view: "recipes", target: "name", title: "Choose a mixing method",
    text: "Choose Straight Mix to mix everything without an initial rest. For a rest before mixing, choose Autolyse for flour and water, Fermentolyse to include starter, or Saltolyse to include salt. Set the rest length in Process Timing later."
  },
  split: {
    view: "recipes", target: "name", title: "Hold back water with bassinage",
    text: "Leave Use Bassinage on No for a single addition. To add water gradually, choose Yes. For 70% hydration, enter 65 for Initial Hydration and 5 for Bassinage Water. Both percentages use flour weight."
  }
};

export function guideForMode(mode) {
  if (mode !== "advanced") return bakingGuide;
  const expand = ids => ids.flatMap(id => id === "formula" ? [id, "method", "split"] : [id]);
  return {
    ...bakingGuide,
    tour: expand(bakingGuide.tour),
    tasks: bakingGuide.tasks.map(expand),
    steps: { ...bakingGuide.steps, ...advancedSteps }
  };
}

export function bakingStep(id, { advanced, recipe, hasRecipes, hasUnits, preview, unmatched, weights }) {
  const step = guideForMode(advanced ? "advanced" : "basic").steps[id];
  if (preview && id === "pantry") return { ...step, text: step.text + " Changes in this sample are temporary." };
  if ((recipeSteps.includes(id) || advancedSteps[id]) && !recipe)
    return { ...step, target: "library", text: "Choose a recipe or select the “New Recipe” button in the library first. This step will follow you into the editor." };
  if (id === "scale" && !hasRecipes)
    return { ...step, view: "recipes", target: "library", text: "Choose the “New Recipe” button first. We’ll open Bake Plan once you’ve created a recipe." };
  if (id === "mix") {
    const rest = !advanced ? "Enter minutes in Autolyse / Rest, or 0 to skip it."
      : recipe.mixingMethod === "straight" ? "Straight Mix skips the initial rest. Leave Autolyse / Rest at 0."
      : "Enter your Method Rest in minutes.";
    return { ...step, text: rest + " Set Mix to the mixing time. Bulk includes your folds. Enter 240 for a four-hour bulk fermentation." };
  }
  if (id === "formula" && recipe.useBassinage)
    return { ...step, text: advanced ? "This recipe splits water between two additions. Leave the base amount unchanged. You’ll review both amounts after choosing a mixing method." : "This recipe uses Advanced split water. Leave the base amount unchanged to preserve it. Choose Advanced in Guide to edit the split." };
  if (id === "split" && weights)
    return { ...step, text: "Leave Use Bassinage on No for one addition. To split 350 g of water per unit, choose Yes, enter 325 g for Initial Water and 25 g for Bassinage Water." };
  if (id === "extras") {
    const amount = weights ? "Set Weight to 50 for 50 g per finished unit." : "Set Percent to 10 for 50 g of berries per 500 g of flour.";
    return { ...step, text: addIngredient + " " + amount };
  }
  if (id === "formula" && weights)
    return { ...step, text: "You’re using Fixed Weights. Choose a unit beside the water amount. For example, 350 g of water with 500 g of flour gives 70% hydration." };
  if (id === "cost" && unmatched.length)
    return { ...step, text: "Check these missing pantry matches before pricing this recipe. " + unmatched.slice(0, 4).join(", ") + ". The estimate only includes matched costs." };
  if (preview && ["save", "finish", "sheet"].includes(id))
    return { ...step, text: {save:"This sample resets when you leave. In your workspace Save Changes keeps recipes, pantry items and plans together.",finish:"In your workspace Complete Production lets you check actual quantities and add finished goods to Inventory. Sample deductions reset when you leave and cannot change stock in your account.",sheet:"Review the date and ingredient pull list. Printing is available in your own workspace."}[id] };
  if (!hasUnits && ["sheet", "finish", "schedule", "feed"].includes(id))
    return { ...step, text: "Set a positive recipe quantity in Bake Plan to populate the sheet and calculations. " + step.text };
  return step;
}
