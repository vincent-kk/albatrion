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

The tools' engine sources are retained for historical content verification.
Historical bundle comparisons require a separate historical schema-form host
through `STEP_ENGINE_BASELINE_PACKAGE_ROOT`. The [source baseline instructions](baselines/README.md)
show how to materialize before-arrays, G0 and BR9 into `out/baselines/` and build
their bundles. The compiled package and native scene judgments use the engine in
`src/`. The [step input index](KEPT-FOR-STEPS.tsv) locates the research tools
named by the workflow.
