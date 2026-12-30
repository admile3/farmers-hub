# Bake Day

[Project context](PROJECT_CONTEXT.md) · [Changelog](CHANGELOG.md)

The schedule logic is in `src/lib/bakeDay.mjs` and the screen is `src/components/BakeDay.jsx`. The Production Sheet prints the same steps.

## How it plans

- Each dough is a chain of steps with fixed rise times. The planner tries different product orders and places each chain as late as it can without overlapping the baker, mixer or oven. Folds may move up to 10 minutes. Up to four products try every order. Larger bakes try a shorter list.
- Final rises respect the proofing capacity in Settings. Temperature still changes rise times through the existing room temperature formula. Fridge rises do not use it.
- Different oven temperatures (25°F or more apart) get 15 minutes between products. A cold oven needs its warm-up time, and that cannot begin during sleep hours.
- If a bake cannot fit around sleep or proofing space, the planner still shows a schedule with a warning.

## Known limits

- One baker, one mixer and one oven. Products do not share an oven load.
- When a dough needs several oven loads, later loads wait after their rise. The screen says how long.
- Times are estimates. Test real recipes and kitchens before advertising exact timings.

## Saved data

Preferences save in `settings.bakeDay` with the rest of the planner. `bakeStart` feeds Calendar. A bake in progress saves by itself in `bakeDayProgress` on the same planner document, and keeps its own copy of the steps. Editing recipes does not change a bake already started.

## Checks

Run `node --test tests/bakeDay.test.mjs`. In a signed-in preview account, start a bake, check off a step, reload and confirm it is still checked off. Undo it, end the bake day and check Calendar and a printed Production Sheet.
