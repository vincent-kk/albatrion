# Propagation core: work kept outside the product tree

This branch is an archive. It shares no history with `1.0.0/step-engine`, is never merged, and has no pull request. It holds a copy of the code that replaces the computing part of the `@canard/schema-form` settlement engine while that code is being proven outside the repository. Product code changes only after the whole specification passes there.

## Layout

`propagation-core/` is one working copy as its checks ran it.

| Path | Holds |
| --- | --- |
| `settle/propagation/` | The computing part: graph, solve, react, commit, operation, engine |
| `settle/types/engineContract/` | The contract between the computing part and the rest of the engine: `formInput.ts`, `formEngine.ts`, `operationOutcome.ts` |
| `settle/blueprintInput/` | Builds the contract's input from the product's Blueprint |
| `settle/publish/`, `settle/entries/` | The publisher and the entry points that read only the contract |
| `harness/` | Loads the product from source with the engine's entries replaced, runs the repository's tests on this code, measures calls and time |
| `core-m1/` | The differential scripts against the reference interpreter and their generators |
| `behaviors/`, `blueprint/`, `record/`, `types/`, `utils/` | Product files copied so that relative imports resolve as they will in the repository |

`core-m1/propagation` is a symbolic link to `../settle/propagation` in the working copy and is not stored here. Run records, `node_modules` and profiles are not stored. Scripts carry the absolute paths of the machine they ran on.

## State of the copy

Each commit message names the working copy it archives and the checks that copy passed.
