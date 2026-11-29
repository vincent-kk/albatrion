---
name: engine-model-check
description: Check a new feature or a behavior change of the @canard/schema-form engine against its calculation model before any engine code is written — state it as a derivation or a reaction, put it into the reference interpreter, and read off what moves and which guarantees it costs. Use when a task adds or changes a control, changes what a rule reads, reacts to or writes, changes load, reset, batch, error, commit or delivery behavior, or changes how values are typed, defaulted or published.
---

# Engine Model Check

The calculation model lives at `packages/canard/schema-form/src/core/engine/assets/MODEL.md`. Its executable form is the reference interpreter under `packages/canard/schema-form/src/core/engine/__tests__/step-reference/`. The differential probe in the engine's `__tests__/differential-probe/` compares the engine with it on generated forms. Model and reference changes establish the expected behavior and its limits before implementation.

The failure this prevents: a behavior is built into the engine, broken tests later show that it contradicts another behavior, and the work returns to the start with an exception clause as the only way out.

## 1. State the change in the model's terms

Read `MODEL.md` sections "Principle" and "Change permissions" first. Then answer every line; "cannot say" is a result and leads to step 2.

- **Kind.** A derivation (a pure function of the current sources, computed by `Solve`: a condition, a type, a derived value, an output rule) or a reaction (a function of two consecutive solved states that returns writes: a default, an `injectTo` entry)? Something that runs after the commit (a listener, `onChange`) is neither: it starts a new operation.
- **For a derivation.** A function of which published outputs? Does it read, directly or through other declarations, anything it decides? Then it is a loop: it converges or ends in the budget error, and with several stable answers the declaration order picks one.
- **For a reaction.** Which difference triggers it (a field appears, a published output changes, a rule is attached)? What does it write, and where? In which layer does it run (with the defaults, one at a time; with the `injectTo` entries, one layer reading one state)?
- **Memory.** Does it remember anything across operations? Each remembered thing is state the saved output cannot carry: one more way a reloaded form differs from the form that kept running.
- **Overlap.** Which other declarations can write the same paths or supply the same setting? The declaration order decides between them; the change may not add a second ordering.
- **Readers.** Does anything read a value that is not the form's published output? The model has one read rule and one stated exception.

## 2. Decide whether the model can hold it

- It cannot be written as a derivation or a reaction: the engine does not take it. Reshape it or decline it.
- It needs something on `MODEL.md`'s "Never do" list (a reaction inside the derivation, a rule that reads an unsolved state, a verdict about a loop without running it, an exception that exists only in the engine, a second write path, a remembered decision of a condition): not acceptable.
- It needs something on the "Ask first" list (a new layer of reactions or a changed order of layers, new memory, a changed budget, a new limit, a second read rule): the owner decides, on the evidence of step 4. Ask with one small form and its reading before and after.

## 3. Put it into the reference first

- Change `MODEL.md` and the reference; no engine file yet.
- Add anchors: small forms with the readings the change must give, as tests in `step-reference/`, named for the behavior.
- Every decision the code needed that the text did not state is either a consequence of the model (then say which sentence) or a new rule (then it goes into `MODEL.md`, and under "Ask first" when a consumer can observe it).

## 4. Run, and read the result

From the repository root, run the reference and the probe in both projects.

```sh
yarn workspace @canard/schema-form test --run --project unit src/core/engine/__tests__/step-reference src/core/engine/__tests__/differential-probe --testTimeout 120000
yarn workspace @canard/schema-form test:verify --run --project verify-unit src/core/engine/__tests__/step-reference src/core/engine/__tests__/differential-probe --testTimeout 120000
```

- **The pinned table of requirement lines and boundary scenes** (`step-reference/scene-comparison/`). Every row that moves is a consumer-visible change and needs a reason; rows that pin the old behavior change with the owner's agreement.
- **The properties on generated forms**: determinism under any evaluation order, termination, replay from the whole state, load and reload, declaration order, batch equals its sequence. An unexplained difference is a finding: fix the definition; never widen a detector to make it pass.
- **The mutation check.** A property counts only while breaking the reference makes it fail. Extend the generators so that they produce forms that use the change, and report the proportion that do.
- **The proofs.** The "Definitions each proof depends on" section in `MODEL.md` names the theorems to re-examine for each changed definition. If a proof has yet to be re-examined, mark the property "tested only" in `MODEL.md`.

What this gives before any engine code exists: whether the change is consistent with everything else, which existing behaviors move, and which limits it brings (a new cause of reload difference, a new place where the declaration order decides, a new loop).

## 5. Build

Only now change the engine. The reference is the oracle: the probe compares engine and reference after every operation, and its registry of differences is empty when they agree. A difference is a defect of the engine or a gap of the model; it is never registered on the engine's side alone. The pull request carries the model change, the reference change, the engine change, the module documents and the changeset together, the documents before the code.
