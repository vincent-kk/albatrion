# Native settlement layout

- `settle/` declares the existing named entry points and the settlement contract.
- `propagation/` owns graph compilation, operations, solving, reactions, and commit.
- `blueprintInput/` translates product blueprints into the propagation input.
- `entries/` binds one engine to a form and accepts form operations.
- `publish/` projects committed lifetimes, reads, and events into the product.
- `types/engineContract/` holds the types shared by the child modules.
- `utils/` holds helpers shared within settlement.
- `__tests__/` holds contract tests, including transferred reading and operation cases.

Named sibling entry imports remain in place. Child modules use the parent organs directly, and the settlement entry point keeps its original names.
Of 108 files audited, 53 native tests and support files moved, and 55 unused v1 fixtures (2,706 lines) were removed. Every old path and consumer appears in the [layout inventory](settle-layout-files.tsv).
The shared audit removed 63 whole paths and eight cases, in addition to unused fields, passes, and four internal re-exports. The [removal ledger](removed.tsv) and [leftover audit](v1-leftovers.tsv) give reasons, readers and load costs.

## Provenance and verification

A token comparison of 376 original product files from the four v1 role directories found one surviving shared source leaf. [readInjectEntries](../../../../src/core/engine/settle/utils/injection/readInjectEntries.ts) normalizes handler-return pairs, consumed by [the native reaction reader](../../../../src/core/engine/settle/propagation/react/utils/runInjectLayer/invokeFixedHandler/readValidatedReturn.ts) at line 27.
The layout inventory accounts for the retained tests and fixtures. The former commit folder leaves no implementation or test in the product.
The live route is [fieldNodeFactory](../../../../src/core/surface/utils/fieldNodeFactory.ts) at line 246, [attachEngineBinding](../../../../src/core/engine/settle/entries/utils/state/attachEngineBinding.ts) at line 18, and [runEngineOperation](../../../../src/core/engine/settle/entries/utils/state/runEngineOperation.ts) at line 25. The package source has one computing route.

Typecheck matched the three baseline diagnostics byte-for-byte. Lint exited 0.
The native scene judge served 2,146 scenes and 7,512 endpoints with zero differences. The named refusals were 400 terminal, 11 injectTo and 4 ref.
The earlier run is preliminary because item E arrived after it finished. The post-audit suite reported 8,905 passed, 3,587 failed and 70 skipped in 2,124 files.

| Class | Rows |
| --- | ---: |
| REFUSED | 2,665 |
| DECIDED | 85 |
| OBSERVATION | 236 |
| BASELINE | 66 |
| TIMEOUT | 1 |
| OTHER | 535 |

The [failing list](../../../../tools/step-engine/lists/failing-tests.tsv) includes one file-collection failure. Baseline identities match the `8929574d1` port run in `tools/step-engine/out/workspace-test-baseline.txt`. Twelve of the 13 timed-out assertions match baseline identities.
Exclusive step counts 00–06 are 857 / 953 / 322 / 987 / 0 / 0 / 66. The refusal ledger assigns 198 to 01 or 03 and 205 to 02 or 03.
The largest OTHER groups are missing scenario nodes (74), batches without a mounted root (48), and rendered textboxes missing (48).
The checker matched all 3,588 test identities and separately reported 533 named runner refusals. A modified report exited 1 and printed both directions of drift.

After the full run, the two orphaned blueprint helpers and four unconsumed shared re-exports were removed and recorded. Typecheck, lint and scenes were rerun on that tree. The checker was rerun on the saved full-suite report, as directed. Two source-structure tests in that report still open the former settlement-role directories.
