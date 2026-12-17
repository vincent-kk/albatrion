# Follow-up: state the outstanding invalidations in the model and bring the interpreter to that text

Same task, branch and constraints as `H6-judge-to-decisions-antigravity.md`. Nothing of parts B, C, D or H6c is committed yet; the working tree is as you left it.

## What was decided

An independent review (`agents-workflow/steps/00-floor/records/H7-MODEL-REVIEW.md`, read all of it first) reached the reading your H6c repair follows: the invalidation made by a whole write is consumed by a successful `Solve`, and a failed first `Solve` consumes none. Vincent allowed the work to continue on that reading. Defaults are not restored after recovery; that stays.

The review also shows that one added sentence is not enough. The model has to say this in every place the reading touches, and your repair differs from the reviewed text in several points. This follow-up does both: the model first, then the interpreter to the model.

## 1. The model (`src/core/engine/assets/MODEL.md`), before any code

Apply section 4 of the review, "Proposed model text": Principle and Objects, Derivation, Reactions and Settlement, A load / Resets / Edge, Properties and proofs. The review gives the wording and the lines it replaces or completes.

- Keep the document's notation and style; where the review says a sentence is kept, keep it.
- For every sentence you add or change, record in the report: the line, the old text, the new text, and whether it is the review's wording verbatim or adapted, with the reason for an adaptation.
- Your three sentences of part D stay unless one now says the same thing twice or contradicts the new text; report either case with the wording you propose.
- If applying a proposed sentence contradicts another sentence of the model that the review does not mention, do not choose: report both sentences and leave that one out.
- Do not restate history ("previously", dates). The model states the present.

## 2. The interpreter, to the text

Replace `State.pendingWhole` (a set of path strings) with what the text defines: the set `I` of instances invalidated by whole writes since the last successful `Solve`.

- Membership belongs to the instance: it moves with a surviving instance (array insertion, removal, move), and a retired instance leaves the set. A path string cannot do this.
- An effective whole write adds its surviving strict descendant instances after the equality test, exactly when its value differs from the path's output at the start of the step; the start of a caller step is `x₀`, not a diagnostic publication. An equal write that is dropped leaves `I` untouched.
- A reset and a load install a whole replacement at each root of their scope and use the same difference test. The review found that the present code marks a reset without the test and leaves a load unmarked; follow the text.
- Every evaluation in a `Solve` reads the same incoming `I`. A successful `Solve` consumes all of it, also with automatic writes off; a throwing expression inside a successful `Solve` gets no retry from it; a failed `Solve` consumes nothing.
- When the first `Solve` fails, `(S₀, I₀) ⊕ w` is stored with memory `M₀`. When the first `Solve` succeeded and a later one fails, the checkpoint has an empty `I`, and the invalidations of the discarded reaction writes are discarded with them.
- `copyState` and the whole-state fixture of the replay tests carry `I`.

The interpreter imports no engine code.

## 3. Tests, each written first and shown failing where the behavior changes

In the `step-reference` test file where each belongs, with the expected values derived from the model text (name the sentence for each in the report):

- the pair of the review's section 2: after a failing context, A writes the root `{ memo: 'm', price: 9 }` once and B writes `/memo = 'm'` and `/price = 9` separately; recovery gives 2 for A and 9 for B; a clone of A's whole state replays to the same result (the T5 requirement);
- two consecutive failures with whole writes at different scopes: both invalidations are outstanding at recovery;
- an array whose item is whole-written during a failure and then moved by an insertion before recovery: the formula of the moved item recomputes, not the item now at the old index;
- recovery with automatic writes off: the empty source is held, the invalidation is consumed, and turning the mode on later gives no retry for that reason alone;
- a direct write to `/price` after the failed reset, failure continuing: recovery gives 2;
- a reset whose original equals the output: nothing is added to `I`;
- a batch of the failing context, the reset and the recovery: each member passes its store, with `I`, to the next, and the readings of every prefix equal those of the same operations one by one;
- the existing cases of the suspended root reset (the decision's scene and the variants) stay and pass.

A case whose expected value you cannot derive from the text is reported as not derived, not asserted.

## 4. Open items: report, do not change

- A full reload of an existing form clears the baseline in `settleInput.ts`, so sibling defaults return after a failed operation followed by a load; the review reads lines 387 and 345 as requiring the existing baseline to be kept. Describe what the code does and what the text says; change nothing for it.
- Anything else of the review's section 5 that the text of section 4 does not decide.

## 5. Verification, one at a time

The two test files; the whole `step-reference` directory with full isolation in the projects that run it; `yarn test:engine`; the full run of the five projects compared by `check-failing-set`; `standingChecks.sh h6e --without-baselines`; `rungates.sh h6e`; `yarn lint`; `yarn typecheck`. The seven-condition check of H6b again only if `solve.ts` or `project.ts` changes.

A comparison test that turns red because the engine differs from the corrected interpreter on a form the engine serves is a finding about the engine: describe it, leave it red, do not list it, do not change the engine. A standing check or scene judge that reads `MODEL.md` or the interpreter's state and fails is reported with its message before anything is adjusted.

## What you may change

`MODEL.md`; the interpreter and its tests under `src/core/engine/__tests__/step-reference/`. Nothing else. Do NOT commit, push, stash or reset. `git`, `yarn`, `npm` alone in their shell call; heavy commands one at a time.

## Deliverable

Append "H6e. Outstanding invalidations" to `agents-workflow/steps/00-floor/records/H6-JUDGE.md`: the table of model sentences (line, old, new, verbatim or adapted), the interpreter changes with file and line, each test with its failing and passing run and the sentence its expectation comes from, the open items, the verification table, and what you ran, only read, and did not check. Report done with `worker_done` in a few lines.
