// Each chapter is also a stand-alone task. Stable step keys are used for resume.
const hero = ".farmhubModuleHeroActions";
const tabs = ".moduleShortcuts";
const totals = ".hubStatGrid";
const panel = ".workspacePanel";

function guide(id, title, chapters) {
  const steps = {};
  const tasks = chapters.map(([task, ...rows]) => [task, ...rows.map(
    ([key, selector, title, text, view, options]) => {
      steps[key] = { selector, title, text, view, ...options };
      return key;
    }
  )]);
  return { id: id + "Guide", title, steps, tasks, tour: Object.keys(steps) };
}

export const moduleGuides = {
  supplyManager: guide("supplyManager", "Supply Manager", [
    ["Create and print a shelf tag",
      ["new", hero, "Save a supply", "Select the “New Supply” button. Enter the supplier, package cost and number of packages to reorder. Choose a QR code or Code 128 barcode for your scanner. Save the supply."],
      ["tags", ".supplyColumns", "Label the shelf", "Select a supply, match the label dimensions to your roll and use the “Print one test label” button. Check that you can read the code before printing a batch.", "Print Tags"]],
    ["Build a reorder list",
      ["scan", ".supplyScan", "Scan a tag", "Scan the shelf tag or enter its code and press Enter. The default quantity goes on your list. A second scan asks before increasing the quantity.", "Scan & Reorder"],
      ["manual", ".supplyLibrary", "Add manually", "Search by supply or supplier and select the “Add to list” button. Use “One-time purchase” for items you do not need to save.", "Supply Library"],
      ["orders", ".supplyOrders", "Track purchases", "Select “Mark ordered” after placing your order with the supplier. Open “Ordered” and select “Receive” when it arrives. Check “Received” for purchase history.", "Reorder List"]]
  ]),
  pricing: guide("pricing", "Products & Pricing", [
    ["Price a product",
      ["start", hero, "Start your product", "Choose the “Add Product” button to enter something you sell. If you already have a draft open, select “Next” to continue with it.", undefined, {
        confirmation: "Product Details opened. Enter your product name, then select “Next” to set your unit and prices.",
        completedSelector: ".pricingProductDetailsPanel"
      }],
      ["name", ".pricingProductDetailsGrid", "Describe what you sell", "Enter your product name and category. Use the “Unit Label” field for the amount a customer buys at one price, such as a bunch, jar, pound or dozen. Enter your retail price for that unit and a wholesale price if you offer one."],
      ["cost", ".pricingProductDetailsGrid ~ .pricingProductDetailsGrid", "Calculate your unit cost", "Enter what you spend on ingredients or materials and how many selling units that produces. For a single item, enter 1. Add packaging per unit, labor and overhead if you know them. You can come back to costs later."],
      ["margin", ".priceReview", "Check your margins", "Compare unit cost with the prices you entered. Each margin shows the share of that selling price left after costs. If a figure is missing, check your prices and costs or continue to save your product."],
      ["save", ".pricingProductDetailsPanel > .formActions:last-child", "Save your product", "Choose the “Save Product” button to add this item to your directory. Wait for confirmation before leaving."]],
    ["Find missing prices",
      ["filter", tabs, "Find products to review", "Select the “Needs pricing” button to find products missing a unit cost or retail price. Select “Below cost” to see products priced below their unit cost. Select “All products” to clear the pricing filter."],
      ["directory", ".pricingDirectoryPanel", "Review your directory", "Search by product name and select a product to edit it. Select the “Refresh” button to reload the directory. Check existing entries before adding another copy."]]
  ]),
  inventory: guide("inventory", "Inventory", [
    ["Count stock",
      ["add", hero, "Record a stock count", "Choose the “Add Item” button. Link an existing product when possible. Enter the amount on hand, unit and location. For example, record 12 jars in the pantry. Add a reorder point and par level, then save the item."],
      ["count", ".stockDirectory", "Adjust on hand", "Find the item and use minus or plus beside On Hand for a real count change. Open the item for larger corrections. If you have 3 jars left and par is 12, plan for 9 more."]],
    ["Check stock and value",
      ["alerts", tabs, "Prioritize restocking", "Select the “Low Stock” or “Out of Stock” button to check what needs restocking. Select “Use/Sell Soon” or “Expired” to review dated items. Check the actual dates before deciding what to do."],
      ["value", totals, "Compare stock values", "Cost reflects money tied up in stock. Wholesale and retail estimate the same stock at different prices. Check missing prices before relying on totals."]]
  ]),
  sales: guide("sales", "Sales", [
    ["Record an itemized sale",
      ["sale", ".saleBasics", "Start a sale", "Set the sale date and payment method. You can record sales here without connecting Square.", "line-items"],
      ["lines", ".salesLineItems", "Enter what sold", "Select a product or use manual entry. For two $8 loaves, enter quantity 2 and unit price 8. Check that the line totals $16.", "line-items"],
      ["save", ".salesEntryPanel", "Check the net amount", "Add a line for each additional product. Review fees, discounts and net revenue before choosing Save sale. Only save actual transactions.", "line-items"]],
    ["Enter a daily total",
      ["daily", ".salesEntryPanel", "Record a market day", "Use one daily total for sales you have not entered individually. Choose the date and market, then enter the amount and adjustments. Exclude sales already imported from Square.", "daily-total"]],
    ["Review and export revenue",
      ["log", ".salesDirectoryPanel", "Check the sales log", "Filter by date or sale type. Find the transaction before entering it again. Open a record to correct it if needed.", "log"],
      ["reports", ".salesChartPanel", "Review your reports", "Compare the reported totals with your market records. Choose a reporting period, then select the “Export Excel” button for the underlying rows.", "reports"],
      ["square", ".salesSquarePanel", "Optional Square sync", "Connect Square only if you want to bring in Square sales. Review the date range and check for overlap with manual totals. Payments still happen in Square.", "reports"]]
  ]),
  orders: guide("orders", "Orders", [
    ["Enter a pickup order",
      ["create", hero, "Create a customer order", "Choose the “New Order” button. Select the customer, set a pickup date and add each product with quantity and price. Check any payment already received before saving."],
      ["review", ".orderDirectory", "Check what is owed", "Find the saved order. Verify pickup details and balance before preparing it. Open the order when you need to record payment or update fulfillment."]],
    ["Plan fulfillment",
      ["queue", tabs, "Work through pickups", "Select the “Overdue” and “Due today” buttons to review pickups before packing. Select “Ready” to see orders awaiting handoff. Mark an order complete only after fulfillment."]]
  ]),
  customers: guide("customers", "Customers", [
    ["Save a contact",
      ["find", ".contactDirectory", "Check for an existing contact", "Search for the customer before adding them. Open an existing contact to update their details and review order history."],
      ["create", hero, "Add a customer", "Choose the “Add Customer” button. Enter their name and preferred contact details. Note what they buy and set a follow-up date if you promised to check in. Save the contact."]],
    ["Plan follow-ups",
      ["follow", tabs, "Build a call list", "Select the “Follow-ups” button to see reminders or “Open orders” to see customers with pending purchases. Select “Wholesale” for business buyers or “All customers” to clear this filter."]]
  ]),
  marketPrep: guide("marketPrep", "Market Prep Planner", [
    ["Plan a market day",
      ["setup", ".marketPrepTopGrid", "Set the market and date", "Name the market and set its date. Check pickups and saved plans before deciding how many units to take."],
      ["forecast", ".marketPrepForecastGrid", "Forecast quantities", "Select a product and add it to the forecast. Compare expected sales with available stock and reserved pickups. Repeat for each product."],
      ["save", hero, "Save the plan", "Choose the “Save Plan” button to keep this market day. Start a New Plan only after saving your work."]],
    ["Pack for the market",
      ["pack", ".marketPrepPrintPackList", "Prepare your pack list", "Review quantities by product. Check off packed items as you load them. Use Print for a paper copy to take to market."]]
  ]),
  lists: guide("lists", "Lists", [
    ["Build a reusable checklist",
      ["new", ".farmhubModuleHeroActions, .listAddItemPanel", "Create a list", "Choose the “New List” button. Give it a reusable name such as Saturday market setup. Save it, then open it to add one item per task, such as pack tablecloths."],
      ["items", ".listAddItemPanel, .listsGrid", "Add checklist items", "Open a saved list, then enter an item and add it. Repeat for each task. If the directory is empty, create a list first."],
      ["find", ".listsFilterBar, .listDetailHeader", "Find a checklist", "Search for the list by name. Open its card below to add items and check them off. Use Back to Lists to return."]],
    ["Review open work",
      ["filter", ".moduleShortcuts, .listDetailHeader", "Check progress", "Select the “Unfinished” button to see remaining work. Select “Empty” for lists that need items or “Completed” for finished checklists."]]
  ]),
  calendar: guide("calendar", "Calendar", [
    ["Schedule an event",
      ["date", ".calendarMainPanel", "Pick a day", "Move to the right month or week and select a date. Check existing commitments before adding a market or delivery."],
      ["add", hero, "Add an event", "Choose the “Add Event” button. Give the event a recognizable title, confirm the date and time, then save. Check the calendar for an existing linked event first."]],
    ["Review your week",
      ["week", tabs, "Choose a time span", "Select the “Week” button to compare production days and markets. Select “Day” for a closer look or “Today” to return to the current date."],
      ["agenda", ".calendarSideStack", "Review the agenda", "Check the selected day and upcoming events. Open an event to see its details. For linked work, update the source record where needed."]]
  ]),
  permitGrant: guide("permitGrant", "Permit & Grant Tracker", [
    ["Track a renewal",
      ["add", hero, "Enter a permit or grant", "Choose the “Add Record” button. Enter the organization, status and applicable dates. For an annual permit, set the renewal date and a reminder, for example 30 days ahead."],
      ["docs", ".permitRecordsPanel", "Keep the document handy", "Edit a record to attach a PDF or image. Save changes to upload it. Once saved, open the document from its row to verify the file."]],
    ["Find deadlines",
      ["due", tabs, "Check deadlines", "Select the “Overdue” or “Due soon” button to review deadlines. Select “Missing docs” to find records that need paperwork."],
      ["search", ".permitFilterPanel", "Narrow the records", "Search by agency or name and combine type and status filters. Clear filters if an expected record is missing."]]
  ]),
  dailyOperations: guide("dailyOperations", "Daily Operations", [
    ["Schedule a routine",
      ["new", hero, "Create a routine", "Select the “New Routine” button to schedule a recurring task. In the form, choose how often it repeats, whether to record a reading and which tag format works with your scanner.", "routines", { completedSelector: panel }],
      ["tag", panel, "Prepare a task tag", "Select the “Tag” button beside your saved routine. Check the task name and code before printing. Put the tag where the task is performed.", "routines"]],
    ["Verify daily work",
      ["scan", panel, "Scan a task", "Scan a task tag only after doing the work. Scanning a simple task records completion immediately. If a reading is required, enter the measurement when prompted.", "scan"],
      ["today", panel, "Complete a scheduled task", "After doing a task, select the circle beside it. Enter a reading if prompted. Select the “History” button to review past completions and readings.", "today"]]
  ]),
  flowerStudio: guide("flowerStudio", "Flower Studio", [
    ["Stock the Flower Garden",
      ["garden", ".flowerStudioLeftStack", "Add a flower", "Select the “Flowers” tab, then the “Add New Flower” button. Enter a stem name, color, cost per stem and available count. Save it. Zone Library can help you find other varieties.", "Flower Garden"],
      ["container", ".flowerStudioLeftStack", "Price the container", "Select the “Containers” tab and record a wrapper or vase with its cost. Include this even for a simple wrapped bouquet.", "Flower Garden"]],
    ["Price and produce a bouquet",
      ["build", "#flower-builder", "Build a bouquet", "Name the arrangement, choose a container and add each flower with stems per bouquet. Check cost against your retail price and save the arrangement.", "Build & Price"],
      ["library", ".flowerStudioRightStack .workspacePanel", "Review arrangements", "Look for the saved recipe. Check its photo, stem lines, packaging and selling price before planning a batch.", "Arrangements"],
      ["make", "#flower-production", "Calculate stems for market", "Choose the arrangement and quantity. For six bouquets with three focal stems each, plan for 18 focal stems. Check stock before recording completed production.", "Production"]]
  ]),
  "farm-apothecary": guide("apothecary", "Farm Apothecary", [
    ["Start a batch",
      ["library", ".apothecaryEditorPanel", "Check saved batches", "Search for a batch or material. Open a batch to continue its log, or start a new one in the next step.", "Batches"],
      ["details", ".apothecaryEditorPanel", "Identify the batch", "Enter a distinctive batch name, type, date and status. Choose a yield unit such as bars or tins so costs can be compared between batches.", "Batch Details"]],
    ["Track production and yield",
      ["materials", ".apothecaryFlowGrid", "Record materials and process", "List ingredients and supplies with amounts and costs. Use the process log for dated observations and changes. Save changes before leaving.", "Production"],
      ["yield", ".apothecaryFlowGrid", "Check finished yield", "Enter the actual number of finished units. Compare material cost with cost per unit. Record finished products only once to avoid duplicate stock.", "Products"]]
  ]),
  spiceKitchen: guide("spiceKitchen", "Spice Kitchen", [
    ["Build a seasoning blend",
      ["pantry", ".spicePantryPanel", "Price pantry ingredients", "Enter a spice, package size, unit and cost. Save the ingredient and repeat for the rest of the blend. Check saved ingredients first to avoid duplicates.", "Pantry"],
      ["blend", ".spiceBuilderPanel", "Build a recipe by parts", "Name your blend. Select a pantry ingredient in the first row and enter its parts. Use the “Add Line” button for each additional ingredient. If an ingredient is missing, use “Quick Add Ingredient” to add it to your pantry and recipe.", "Recipe Builder"],
      ["review", ".spiceLibraryPanel", "Review the saved formula", "Search for the blend and expand it. Check cost per finished ounce, ingredient ratios and whether it appears in the product directory.", "Recipes"]],
    ["Scale a recipe",
      ["scale", ".spiceCalculatorPanel", "Scale your blend", "Select a saved recipe. Enter how much finished blend you want in “Target Amount” and choose the unit. The Batch Scaler calculates how much of each ingredient you’ll need.", "Batch Scaler"]]
  ]),
  preservedFoods: guide("preserved", "Preserved Foods", [
    ["Organize a tested recipe",
      ["pantry", "#preserved-pantry", "Stock your pantry", "Add each ingredient with its purchase quantity, unit and cost. Use a consistent unit when comparing package prices.", "Pantry"],
      ["recipe", "#preserved-recipes", "Record a tested recipe", "Name the recipe and enter the ingredients and yield from a tested source. Keep the source and processing instructions with your notes. Cost calculations cannot establish safety.", "Recipe Builder"],
      ["find", "#preserved-library", "Check saved recipes", "Search for the recipe and check its ingredients and expected yield against your source before starting a batch.", "Recipes"]],
    ["Document a batch",
      ["brine", "#preserved-brine", "Review brine quantities", "Use the calculator only when it matches your tested recipe. Keep the prescribed proportions and processing method.", "Batches"],
      ["batch", "#preserved-batches", "Log a production run", "Record the actual batch date, yield and readings. Verify the jar count before adding finished goods to stock. A recorded pH alone does not establish shelf stability.", "Batches"]]
  ]),
  plantingScheduler: guide("planting", "Planting Scheduler", [
    ["Schedule a planting",
      ["templates", panel, "Check crop templates", "Look for an existing crop and variety. Reuse its timing for successive plantings. If the library is empty, create your first template in Builder.", "Templates"],
      ["builder", panel, "Set dates and quantities", "Choose the template editor for reusable crop timing. Save it, then use the planting batch editor to choose your crop, location, start date and quantity. Save the batch.", "Builder"]],
    ["Review field work",
      ["batches", panel, "Compare planting batches", "Review the crop and location for each batch. Check dates when planning successive harvests or editing a planting.", "Batches"],
      ["tasks", panel, "Check scheduled tasks", "Review upcoming work by date and crop. Mark tasks complete as you finish them. Check the source batch if a date looks wrong.", "Tasks"]]
  ]),
  "herd-tracker": guide("herd", "Herd Tracker", [
    ["Register livestock",
      ["choose", tabs, "Choose a tracking method", "Select the “Animals” button for individual histories or “Groups & Lots” for a flock or cohort. Save any current edits before changing views."],
      ["record", panel, "Identify an animal or group", "In Animals or Groups & Lots, choose the add action. Enter a unique tag or lot name, species and location. Check the head count for groups before saving."]],
    ["Track costs and readiness",
      ["costs", tabs, "Review input costs", "Choose the “Input Costs” button for feed and other shared expenses. Record the purchase once and allocate it to the animals or groups that used it."],
      ["ready", tabs, "Review the Ready Queue", "Choose the “Ready Queue” button to check which records are marked ready for processing. Confirm the tag or lot before continuing to Butcher Board."]]
  ]),
  livestock: guide("butcher", "Butcher Board", [
    ["Plan a processing batch",
      ["ready", panel, "Review the Ready Queue", "Check the animal or group from Herd Tracker. Choose the matching record for processing. If you track livestock elsewhere, you can use Manual Batch instead.", "Ready Queue"],
      ["details", ".butcherBoardEditorPanel", "Record weights and costs", "Name the batch and record actual weights and expenses. Use consistent weight units. Review the yield figures before allocating costs.", "Batch Details"]],
    ["Review cuts and costs",
      ["cuts", panel, "Account for finished cuts", "Enter each finished cut, quantity and weight. Check allocated costs and selling prices. Verify quantities before sending anything to the product directory.", "Cuts & Costs"],
      ["history", panel, "Find a saved batch", "Review the batch list before starting a new record. Open an existing batch to finish entering weights or reconcile finished cuts.", "Batches"]]
  ]),
  thermalPrinter: guide("thermal", "Thermal Printer", [
    ["Prepare a label queue",
      ["queue", ".thermalBatchPanel", "Load PNG labels", "Browse for PNG files or drop them into the queue. Set copies for each design and arrange the print order. Check the total before printing."],
      ["preview", tabs, "Inspect the preview", "Choose the “Preview” button after loading a label. Check that text, edges and barcodes are visible. Close the preview to continue."]],
    ["Test before printing",
      ["size", ".thermalSettingsPanel", "Match the label stock", "Set the width and height to match the roll. Choose the “Universal” button to use the system print dialog. Direct requires a compatible connection and browser."],
      ["test", ".thermalSettingsPanel", "Print one test label", "Load the correct roll and choose the “Print one test label” button. Check orientation, margins and barcode readability on the printed label. Adjust and retest if necessary."],
      ["batch", tabs, "Release the batch", "After the test passes, choose the “Print batch” button only when you are ready to print the whole queue. Check the printer and paper size again if a print dialog opens."]]
  ])
};

// Match only completion messages emitted after the module's own save succeeds.
export const confirmations = {
  supplyManager: {new:["Supply saved"],scan:["Added to reorder list"],manual:["Added to reorder list"],orders:["Marked ordered","Received"]},
  pricing: { save: ["Product saved.", "Flower Studio arrangement pricing saved.", "Spice Kitchen package pricing saved."] },
  customers: { create: ["Customer saved."] },
  orders: { create: ["Order saved"] },
  inventory: { add: ["Inventory item saved.", "Inventory item updated."] },
  sales: { save: ["Sale saved."], daily: ["Daily sales total saved."] },
  marketPrep: { save: ["Market prep plan saved."] },
  lists: { new: ["List created."] },
  calendar: { add: ["Calendar event saved."] },
  permitGrant: { add: ["Record saved.", "Document uploaded and record saved."], docs: ["Document uploaded and record saved."] },
  dailyOperations: { new: ["Routine saved"] },
  flowerStudio: { garden: ["Flower saved.", "Flower updated."], container: ["Container saved.", "Container updated."], build: ["Arrangement saved.", "Arrangement updated."] },
  "farm-apothecary": { details: ["Batch changes saved.", "New apothecary batch saved."] },
  spiceKitchen: { pantry: ["Ingredient saved.", "Ingredient updated."], blend: ["Recipe saved.", "Recipe updated."] },
  preservedFoods: { pantry: ["Ingredient saved.", "Ingredient updated."], recipe: ["Recipe saved.", "Recipe updated."] },
  plantingScheduler: { builder: ["Crop template saved.", "Planting batch saved."] },
  "herd-tracker": { record: ["Herd record saved"] },
  livestock: { details: ["Batch saved"], cuts: ["Batch saved"] },
  thermalPrinter: { queue: ["Labels loaded"] }
};
