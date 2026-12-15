# Task: review whether the model's behavior after a failed whole write serves its purpose

Repository: /Users/Vincent/Workspace/albatrion, branch `v2/step-00-baseline` (current workspace). Package: `packages/canard/schema-form` (below, paths are relative to it). This is a review. Change no tracked file except the report named at the end. Do not commit, push, stash or reset. `git`, `yarn`, `npm` are run as the only command in their shell call (no pipes, no `cd`, no env prefix).

You are asked for an independent judgment. The coordinator has a preference among the options below and it is deliberately not stated as a conclusion; if your reading of the model leads elsewhere, say so plainly. A disagreement is a useful result.

## The model and its role

`src/core/engine/assets/MODEL.md` is the calculation model of the form engine. The correctness of a behavior is decided by the model alone: the engine and the reference interpreter (`src/core/engine/__tests__/step-reference/`) are both judged against it. So a gap or an ambiguity in the model is repaired in the model first, and the repair has to follow from the model's own logic, not be a sentence bolted on for one scene.

`MODEL.md` has uncommitted edits by another worker at lines 222 and 224 (three sentences about loops). They are not the subject of this review; read the file as it is on disk.

## The case

Schema: the root object is active when `@.open === true && ./price !== 1`; `price` is derived as `@.fail ? 1 : 2`; `memo` is a plain string. Operations:

1. load `{ memo: 'original' }` with context `{ open: true, fail: false }` → `{ memo: 'original', price: 2 }`;
2. write `/memo = 'edited'`;
3. context `{ open: true, fail: true }` → the root gate and `price` form a loop that does not converge; the first `Solve` ends in the budget error;
4. reset the root (a subtree reset at the root path: it loads the slot's original data, `{ memo: 'original' }`) while the failure lasts → the first `Solve` fails again;
5. context `{ open: true, fail: false }` (recovery) → the `Solve` succeeds;
6. write `/memo = 'later'`.

Vincent's decision for operation 4 (`agents-workflow/behavior/DECISIONS.md`, bullet "정지된 루트의 초기화"): during the failure the root is published as absent; the reset takes effect, so recovery shows the loaded value.

The question is what `price` is at operations 5 and 6. The reference interpreter at `HEAD` gives a live `price` with no value and no output, at 5 and at 6; the first load of the same data gives 2, and recovery without the reset (5 applied to the state after 3) gives 2. The engine under test refuses this form at construction (`gate at #`), so there is no engine value.

## The sentences involved

Read them in context; line numbers are approximate.

- The whole state `σ` and the working memory that expires at the operation's boundary (lines 86–96).
- The derived field: `stale(p) ⇔ (d, c) ≠ K(p) ∨ p appeared ∨ an ancestor of p was invalidated by a whole write since the previous Solve`, the value rule, and the paragraph after it (lines 196–206), including "keys change only at its end" and the sentence about a throwing expression and a consumed whole write.
- How a write is judged, including "An effective whole write invalidates its derived descendants exactly when its value differs from the path's output at the start of the step" (around line 282).
- The budget error (around line 345): what is committed when the first `Solve` succeeded and what is stored when it failed.
- A load and its protection (lines 386–393) and resets (line 411).
- The theorems and where they are stated (lines 450–490), in particular replay from the whole state and initial values.

## The readings

- **Reading 1, the text as written.** When the first `Solve` fails, the sources `S₀ ⊕ w` are stored and memory stays `M₀`; the invalidation made by the whole write is working memory and expires with the operation. At operation 5 `price` is not stale (its key and inputs agree, it did not appear relative to the last successful commit), so it holds its source, which the reset emptied. `price` stays empty until its inputs change.
- **Reading 2, outstanding invalidations.** An invalidation made by a whole write is discharged at the end of a successful `Solve`, as keys advance only there; a failed first `Solve` discharges none. The state then carries the outstanding invalidations between a failed first `Solve` and the next successful one. At operation 5 `price` is stale and becomes 2. Defaults are not restored (a sibling with a default stays empty after recovery), as the budget error's checkpoint has no default.
- **Reading 3, the write forgets keys.** A whole write removes the keys of the derived fields beneath it, so no new state is needed and the first term of `stale` applies.
- **Reading 4, the failed operation stays pending.** The state carries the unsettled operation (its load scope, protection and appearance baseline), and the next successful settlement completes it; recovery then equals a first load, defaults included.

Another reading you find is welcome.

## What to answer

1. **What does the model, as written, give for `price` at operations 5 and 6?** Derive it from the sentences, step by step. Say where the text is ambiguous and which words make it so.
2. **Is that behavior fit for the model's purpose?** Judge by the model's own stated aims and theorems (what a whole write means, what survives a budget error, replay from the whole state, agreement of a form with a reload of its own output, the rule that no failure record is state), not by taste. Name any theorem or sentence a reading breaks.
3. **Which reading should the model state, and why not the others?** For each reading: is it consistent with every sentence listed above, what state it adds to `σ`, what it does to the throwing-expression sentence, to a second consecutive failure, to a batch, to a write that is dropped as equal, to defaults and injections after recovery, and what it costs an engine that must implement it. If none is acceptable as described, say what would be.
4. **If the model should change, where?** Name each sentence that has to change for the reading to hold without contradiction (not only the one where a sentence could be added), and give the wording you would use, in the document's style. Say whether the theorems' table needs a row or a reference changed.
5. **Anything in this case the readings above do not cover** that a later step would trip on (for example the same case one level down, at a nested object; a reset issued after an unrelated write; a load instead of a reset).

You may run the reference interpreter to observe (`src/core/engine/__tests__/step-reference/step.ts`; a scratch test file that you delete afterwards, or one outside the tracked tree). The working tree holds another worker's uncommitted repair of the interpreter that implements Reading 2 (`settleInput.ts`, `types.ts`, `copyState.ts`, `fixtures/stateReplay.setup.ts`, and `compileSchema.ts`, `solve.ts`, `project.ts` for two other repairs); the interpreter's present output is therefore not evidence for any reading. A run shows what the code does; your answer rests on the model's text.

## Deliverable

Write `agents-workflow/steps/00-floor/records/H7-MODEL-REVIEW.md` in Korean (headings, quoted model sentences, identifiers and proposed wording stay in English). Its first line is the verdict in one of three forms: "Reading N is what the model should state" with N, "none of the readings: <what instead>", or "the model as written is right and nothing changes". Then the five answers, and a closing section that separates what you derived from the text, what you ran, and what you did not check. Report done with `worker_done`, giving the verdict line and whether you agree that defaults stay unrestored after recovery.
