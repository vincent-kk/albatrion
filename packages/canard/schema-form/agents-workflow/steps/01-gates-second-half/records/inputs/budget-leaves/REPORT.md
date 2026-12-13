# Loop budget: observed retained values

Runs: probe.mts (original evidence: probe.mts), raw product (original evidence: product.log), new (original evidence: new.log), reference (original evidence: reference.log). Each JSON line is one boundary, including root output, each requested node reading, and thrown/reported diagnostics. `<undefined>` means undefined or no node; `/extra` is an opaque root key without a node. Root key order is preserved in the logs.
From the package directory, `S=$EVIDENCE_ROOT`; run `ARM=product TSX_DISABLE_CACHE=1 TMPDIR=$S/budget-leaves node --import tsx --import $S/gates-sp3/judge/ref-gates/register.mjs $S/budget-leaves/probe.mts`; for new use `ARM=new P1_ARM=new` and add `--import $S/gates-sp3/harness/register.mjs` before the judge import; for reference use `ARM=reference` and the product imports. All three exited 0. New route counters: 3 attached/core, 0 product/unrouted/switched.

Each line below compares the first budget-exceeding operation with its immediately preceding value; yes means all caller-supplied data is present, even if derived fields were added.
- A product: `{count:1,rows:[{price:64,total:64,note:'first'}]}`; written yes; other changes `/rows/0/price`, `/rows/0/total`.
- A new: `{count:1,rows:[{price:64,total:64,note:'first'}]}`; written yes; other changes `/rows/0/price`, `/rows/0/total`.
- A reference: `{count:1,rows:[{note:'first',price:64,total:64}]}`; written yes; other changes `/rows/0/price`, `/rows/0/total`.
- B product: `{rate:5,a:64,b:64}`; written yes; other changes `/a`, `/b`.
- B new: `{rate:5,a:64,b:64}`; written yes; other changes `/a`, `/b`.
- B reference: `{a:64,b:64,rate:5}`; written yes; other changes `/a`, `/b`.
- C product: `{rate:5,a:64,b:64,extra:'x'}`; written yes; other changes `/a`, `/b`.
- C new: `{rate:5,a:64,b:64,extra:'x'}`; written yes; other changes `/a`, `/b`.
- C reference: `{a:64,b:64,extra:'x',rate:5}`; written yes; other changes `/a`, `/b`.

A starts with root `{count:1}` and `/rows=[]`; `/count=2` also exceeds budget while preserving the row, then removal yields `{count:2}` and `/count=3` yields `{count:3}`, without errors. B and C load stably as `{rate:0}` with `/a` and `/b` undefined; writing `/rate=0` after exhaustion restores `{rate:0}` in B and `{rate:0,extra:'x'}` in C, without error. All engines agree on these values, ignoring key order.
Product and new throw and report `SCHEMA_FORM_ERROR.BUDGET_EXCEEDED`, phase `solve`, cause `loop`: message `Settlement budget exceeded at /rows` on A insert, `/count` on A's next write, `/rate` on B and the empty root path on C. Members are `/rows/0/price`, `/rows/0/total` in A and `/a`, `/b` in B/C. Reference returns `kind: solve` with those member paths instead of throwing. New's A diagnostics have empty declaration schema paths and participant kinds, unlike product; raw logs preserve all details.

Model quotations (`PKG/src/core/engine/assets/MODEL.md`):
- L224: “On loop exhaustion restore the last complete sweep, block its downstream components and complete independent ones.”
- L304: “A refusal installs and charges none of them.” L306: “If either limit is exceeded, the whole layer is refused before any invocation or ledger change.” L454: “The whole layer is refused.”
- L345: “A budget error selects a checkpoint. When the first `Solve` succeeded, the committed state is that first solved state: the caller's writes with every condition, type and derived value calculated, no default, no injection, memory as of that `Solve`. When the first `Solve` itself fails, the sources `S₀ ⊕ w` are stored, memory stays `M₀`, and `x₀` stays the baseline of the next settlement; the form publishes the diagnostic readings of the last complete sweep, including replacements selected by conditions outside the exhausted loop. An entering replacement selected by an exhausted loop is inactive in those readings. The error is reported either way.”
- L434: “The edge compares the published readings at the first and last public boundary of the chain: the last successful commit, or the diagnostic sweep when the first `Solve` of that boundary's settlement failed.” “A failed first `Solve` does not change the baseline of the next settlement: that stays `x₀` (`settlementBaselines.test.ts`, `edgeObservation.test.ts`, `settlementEdgeFailures.test.ts`).”
- L453: “For finite input and a finite authored template graph, a settlement ends in a commit or a budget error with the checkpoint of Settlement.”

Consumer documents (`documents/docs/canard/schema-form`): `schema-reference.mdx:155`: “A nonconvergent injection cycle stops at the 65th firing of one declaration along one lineage (the budget is 64 charged attempts): caller writes remain, that settlement's automatic writes roll back, and diagnostics degrade with `exceededBudget: 'inject'` and the exception `Settlement budget exceeded at <path>`.” This describes injection cycles; no consumer sentence found that states what a derived loop budget error leaves in the form value. `error-reference.mdx:75` specifies the error and phase, not retained values.
