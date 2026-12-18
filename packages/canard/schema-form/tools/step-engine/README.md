# Step engine verification tools

The scene judge opens the schema-form workspace's public construction and mount
entries. The reference interpreter and scene oracle are independent. A form that
cannot be constructed ends with a `JSONSchemaError` whose `details.refusal`
identifies the feature.

## Native judgments

Run these commands from the schema-form package directory.

- `zsh tools/step-engine/harness/rungates.sh scenes` compares admitted scenes
  against the independent reference and records every construction refusal.
- `zsh tools/step-engine/harness/standingChecks.sh scenes measure` checks the
  admitted scenes and refusal names against the corpus categories.
- `node --import tsx tools/step-engine/harness/budgetReportAssertions.mts` checks
  public report fields and native budget participants. The array-extent witness
  seeds its counter with an instrumentation hook.
- `zsh tools/step-engine/harness/instr/build.sh` builds the Darwin counters.
  Set `STEP_ENGINE_NODE_HEADERS` when Node's headers are outside its include
  directory.

The scene judge defaults to the [frozen oracle and G0 scene records](fixtures/fixed-records/).
`GATES_BASELINE_RUN` and `GATES_ROUTE_BASELINE` accept explicit input paths.
Outputs go under ignored `out/`.

Retired-instruction comparisons use the BR9 source tree selected by
`STEP_ENGINE_BR9` and a separate historical schema-form host selected by
`STEP_ENGINE_BASELINE_PACKAGE_ROOT`.

`zsh tools/step-engine/harness/fieldVisitorCounts.sh <output-directory> <records-directory> <label>`
counts calls in the current source engine and checks for new functions whose
call counts grow with form width. The baseline directory supplies
`<label>-counts-<scenario>.json` for each scenario. With only an output
directory, the command resolves the BR9 records through `STEP_ENGINE_BR9_COUNTS`
or `gates-br9/out` under `STEP_ENGINE_BASELINES`. The comparison baseline needs
to be established for the current source measurement.
