---
name: engine-model-check
description: Check a new feature or a behavior change of the @canard/schema-form engine against its Lean calculation model before any engine code is written — decide whether the model owns the behavior, run the scene in Lean, and use its output as the expected result. Use when a task adds or changes a control, changes what a rule reads, reacts to or writes, changes load, reset, batch, error, commit or delivery behavior, or changes how values are typed, defaulted or published.
---

# Engine Model Check

The calculation model is the Lean package at `packages/canard/schema-form/models`. Its output is the correct answer; the engine, the interpreter under `src/core/engine/__tests__/step-reference/` and old test expectations are not. Read `models/AGENTS.md` before running it.

The failure this prevents: a behavior is built into the engine, broken tests later show that it contradicts another behavior, and the work returns to the start with an exception clause as the only way out.

## 1. Find the owner of the behavior

| The change concerns | Owner |
| --- | --- |
| Waves, activation, defaults, `derived`, `inject`, write order, protection, hidden values, `omitEmpty`, limits | The Lean model |
| The same rules in the words of a form, and what Vincent decided | `agents-workflow/behavior/DECISIONS.md` |
| Value conversion, kind and schema merging, virtual groups, interaction, failure reports, delivery | The `DETAIL.md` of the engine module |

A behavior that none of them states is undecided. Ask Vincent; do not choose silently.

## 2. Ask the model

- Look for a scene in `tools/model-scenes/scenes.json` that already shows the behavior.
- Otherwise add one to `tools/model-scenes/Scenes.lean`: schema, initial value, ordered inputs and watched paths. Run it with the commands in `agents-workflow/steps/00-floor/WAVE-ENGINE.md`, and copy the output into `scenes.json`.
- An expression or handler the adapter cannot bind is a coverage gap. Record it; never replace it with an assumed result.

## 3. When the answer looks wrong

Stop. Do not change `models/` and do not add an exception to the engine. Report the schema, initial value, input order, expected and actual result, and the first wave that differs. Vincent decides, and the model changes in its own repository first.

## 4. Build

- Update the owning document before the code.
- The engine may compute only what changed, but values, request order, firing and failures equal the model's. A mechanism that applies only to some form shapes is an exception, not an optimization.
- Prove the check works: break the rule once and see the scene fail.
- Every expected value that changes names the scene or the decision it comes from.
