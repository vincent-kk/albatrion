# Judge record changes
Compared with gates-def-3; copied files are listed below.
- `DEFINITION.md`: unchanged.
- `baseline/oracle.mjs`: unchanged.
- `baseline/run.json`: unchanged.
- `baseline/schema.mjs`: unchanged.
- `classes.mjs`: unchanged.
- `engines.mts`: changed.
- `oracle.mjs`: unchanged.
- `run.mts`: changed.
- `scenes.mjs`: changed.
- `schema.mjs`: unchanged.
Omitted from the earlier record: `AMEND-report.md`, `run.json`, `sample.json`, `worker-report.txt`.
Scenes: 2207 -> 2242; 35 added. Witnesses: 32 -> 32.
- `member-departure-selection`: `direct-control`, `allOf-root-false`, `allOf-root-minimal`, `gated-oneOf-root`, `root-discriminator-overlay`, `root-if-overlay`, `allOf-root-true`.
- `concurrent-member-selection`: `root-discriminator-overlay/close-first`, `root-discriminator-overlay/selection-first`, `root-discriminator-overlay/separate`, `root-if-overlay/close-first`, `root-if-overlay/selection-first`, `root-if-overlay/separate`.
- `defects`: `original-on-type-change`, `default-dependency`, `fresh-detached-derivation`, `declared-own-key`, `item-fold-reset`, `item-fold-load`, `item-fold-update`.
- `reference-sibling`: `G2-a/0`, `G2-b/000`, `G2-b/001`, `G2-b/010`, `G2-b/011`, `G2-a/1`, `G2-b/100`, `G2-b/101`, `G2-b/110`, `G2-b/111`, `G2-c`, `G2-d`, `G2-e`, `G2-f`, `G2-g`.
`engines.mts`:
- Imports the reference schema compiler and exposes watch paths.
- Accepts a configurable operation copier for both engines.
- Returns the watch query alongside existing engine results.
`run.mts`:
- Requires an output path and records route and endpoint counts.
- Supports reference-oracle scenes, custom copying, and watch assertions.
- Writes route data and changes the failure conditions and console summary.
`ref-gates/` compared with gates-g0/judge/ref-gates:
- added: `files/compileSchema/collectSchemaDeclarations.ts`, `files/compileSchema/compiledTemplate.ts`, `files/compileSchema/controlGroup.ts`, `files/compileSchema.ts`, `files/conjoinSelectedConstraints.ts`.
- unchanged: `files/editArray.ts`, `files/pruneCapacity.ts`, `files/readReferenceInactiveSources.ts`, `files/replaceOwnSource.ts`, `files/retire/applyDepartureSources.ts`, `files/retire/restoreMiddleSources/restoreSource.ts`, `files/retire.ts`, `files/settleInput/pendingDefaults.ts`, `files/settleInput/refreshSources.ts`, `files/settleInput/resizeArrayOrigins.ts`, `files/settleInput/solveOccurrenceLayout/bindCandidate.ts`, `files/settleInput.ts`, `files/solve/consumedFacts.ts`, `files/solve.ts`, `files/writeSource.ts`, `hook.mjs`, `register.mjs`, `replacements.mjs`.
- changed: `files/project.ts`, `files/types.ts`.
