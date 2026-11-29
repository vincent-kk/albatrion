/** Baseline classes in catalogue order, including the stripped class where applicable. */
export const expectedClasses = `
requirements/budgetErrors.ts | node flips its own presence | sequential | error differs
requirements/budgetErrors.ts | participants of a presence loop | sequential | error as expected
requirements/budgetErrors.ts | H1 | sequential | error as expected
requirements/budgetErrors.ts | loop without a fixed point | sequential | error differs
requirements/budgetErrors.ts | conditions that negate each other | sequential | error differs
requirements/budgetErrors.ts | unreachable fixed point | sequential | error differs
requirements/chainLengths.ts | chain gate 26 | sequential | same
requirements/chainLengths.ts | chain gate 51 | sequential | same
requirements/chainLengths.ts | chain default 26 | sequential | same
requirements/chainLengths.ts | chain default 51 | sequential | same
requirements/chainLengths.ts | chain derived 26 | sequential | same
requirements/chainLengths.ts | chain derived 51 | sequential | same
requirements/chainLengths.ts | chain mixed 26 | sequential | same
requirements/chainLengths.ts | chain mixed 26 | fresh | same
requirements/chainLengths.ts | chain mixed 51 | sequential | same
requirements/chainLengths.ts | chain mixed 51 | fresh | same
requirements/defaultChoices.ts | fill | sequential | same
requirements/defaultChoices.ts | fill | fresh | same
requirements/defaultChoices.ts | C1 load | sequential | same
requirements/defaultChoices.ts | C1 load | fresh | same
requirements/defaultChoices.ts | M3 | sequential | same
requirements/defaultsAfterWholeWrites.ts | order attack M2 | sequential | differs
requirements/defaultsAfterWholeWrites.ts | pass attack P9 | sequential | same
requirements/eventRuleChains.ts | pass attack P6 | sequential | unset | same
requirements/eventRuleChains.ts | pass attack P12 | sequential | same
requirements/eventRuleChains.ts | model audit F2 | sequential | differs
requirements/eventRuleChains.ts | order attack M4 | sequential | unset | same
requirements/intermediateEffects.ts | D | sequential | outside
requirements/intermediateEffects.ts | D | fresh | outside
requirements/intermediateEffects.ts | X1 | sequential | same
requirements/intermediateEffects.ts | X1 | fresh | same
requirements/intermediateEffects.ts | X5 | sequential | same
requirements/intermediateEffects.ts | X5 | fresh | same
requirements/intermediateEffects.ts | X6 | sequential | same
requirements/intermediateEffects.ts | X6 | fresh | same
requirements/intermediateEffects.ts | X6 array | sequential | same
requirements/intermediateEffects.ts | X6 array | fresh | same
requirements/intermediateEffects.ts | 632 | sequential | same
requirements/intermediateEffects.ts | 632 | fresh | same
requirements/intermediateEffects.ts | X2 | sequential | same
requirements/intermediateEffects.ts | X2 | fresh | same
requirements/intermediateEffects.ts | X3 | sequential | same
requirements/intermediateEffects.ts | X3 | fresh | same
requirements/intermediateEffects.ts | GAP-1 | sequential | same
requirements/intermediateEffects.ts | middle-pass write | sequential | unset | same
requirements/intermediateEffects.ts | H2 | sequential | differs
requirements/intermediateEffects.ts | M5 | sequential | unset | same
requirements/intermediateEffects.ts | M4 | sequential | unset | same
requirements/lateWriters.ts | B1 | sequential | same
requirements/lateWriters.ts | B2 | sequential | same
requirements/lateWriters.ts | B3 | sequential | unset | differs
requirements/leaveAndReturn.ts | order attack C8 | sequential | same
requirements/leaveAndReturn.ts | pass attack P3 | sequential | same
requirements/parentChildDefaults.ts | model attack C11-A | sequential | same
requirements/parentChildDefaults.ts | order attack N1 | sequential | same
requirements/parentChildDefaults.ts | order attack N6 | sequential | same
requirements/parentChildDefaults.ts | A derived child reads the object default | sequential | same
requirements/parentChildDefaults.ts | A derived child reads the object default | fresh | same
requirements/parentChildDefaults.ts | A sibling selects the object default before a derived child runs | sequential | same
requirements/parentChildDefaults.ts | A sibling selects the object default before a derived child runs | fresh | same
requirements/parentChildDefaults.ts | An entering object takes its default before a derived child runs | sequential | same
requirements/parentChildDefaults.ts | An entering object takes its default before a derived child runs | fresh | same
requirements/parentChildDefaults.ts | A pushed item takes its default before a derived child runs | sequential | same
requirements/parentChildDefaults.ts | A pushed item takes its default before a derived child runs | fresh | same
requirements/parentChildDefaults.ts | A derived grandchild reads the object default | sequential | same
requirements/parentChildDefaults.ts | A derived grandchild reads the object default | fresh | same
requirements/parentChildDefaults.ts | An object takes its default before a child reading elsewhere runs | sequential | same
requirements/parentChildDefaults.ts | An object takes its default before a child reading elsewhere runs | fresh | same
requirements/parentChildDefaults.ts | A child injects a value supplied by its object default | sequential | same
requirements/parentChildDefaults.ts | A child injects a value supplied by its object default | fresh | same
requirements/rankAcrossWaves.ts | order attack M9 | sequential | same
requirements/rankAcrossWaves.ts | order attack M10 | sequential | unset | differs
requirements/rewrittenDerivedTargets.ts | pass attack P5 | sequential | same
requirements/rewrittenDerivedTargets.ts | pass attack P5 | fresh | same
requirements/ruleKindOrder.ts | order attack M1 | sequential | unset | same
requirements/ruleKindOrder.ts | order attack M3 | sequential | outside
requirements/ruleKindOrder.ts | order attack M8 | sequential | unset | same
requirements/ruleKindOrder.ts | order attack N5 | sequential | outside
requirements/ruleKindOrder.ts | pass attack P1 | sequential | unset | same
requirements/ruleKindOrder.ts | pass attack P2 | sequential | outside
requirements/ruleKindOrder.ts | model attack C3 | sequential | same
requirements/ruleKindOrder.ts | model audit F1 | sequential | unset | same
requirements/sharedItemDeclarations.ts | pass attack P7 | sequential | unset | same
requirements/stagedRules.ts | stage attack F1 | sequential | unset | same
requirements/stagedRules.ts | stage attack F3 | sequential | outside
requirements/stagedRules.ts | stage attack F4 | sequential | same
requirements/stagedRules.ts | stage attack F5 | sequential | outside
requirements/termination.ts | order attack M5B | sequential | outside
requirements/termination.ts | order attack M6 | sequential | same
requirements/termination.ts | order attack M7 | sequential | unset | same
requirements/termination.ts | order attack M11 | sequential | error differs
requirements/termination.ts | pass attack P13 | sequential | outside
requirements/termination.ts | model audit F3 | sequential | error differs
requirements/termination.ts | order attack N4 | sequential | error differs
requirements/termination.ts | B9 | sequential | same
requirements/termination.ts | pass attack P10 | sequential | differs
requirements/termination.ts | model attack C1 | sequential | error differs
requirements/termination.ts | B4 | sequential | same
requirements/termination.ts | B5 | sequential | same
requirements/termination.ts | B6 | sequential | same
requirements/undeterminedCandidates.ts | P4: a child gate reads a sibling the root primes out | sequential | same
requirements/undeterminedCandidates.ts | P4: a child gate reads a sibling the root primes out | fresh | same
requirements/undeterminedCandidates.ts | derived write on a node present only in a middle pass | sequential | same
requirements/undeterminedCandidates.ts | unsetValue fires again on a fresh load | sequential | unset | differs
scenes/batchedWrites.ts | batched-writes/untouched-union-keeps-its-value | sequential | same
scenes/batchedWrites.ts | batched-writes/untouched-union-keeps-its-value | batch | same
scenes/batchedWrites.ts | batched-writes/untouched-omit-empty-item | sequential | same
scenes/batchedWrites.ts | batched-writes/untouched-omit-empty-item | batch | same
scenes/batchedWrites.ts | batched-writes/untouched-nullable-item-without-value | sequential | same
scenes/batchedWrites.ts | batched-writes/untouched-nullable-item-without-value | batch | same
scenes/batchedWrites.ts | batched-writes/untouched-trailing-empty-items | sequential | same
scenes/batchedWrites.ts | batched-writes/untouched-trailing-empty-items | batch | same
scenes/batchedWrites.ts | batched-writes/write-into-a-position-the-output-omits | sequential | same
scenes/batchedWrites.ts | batched-writes/write-into-a-position-the-output-omits | batch | same
scenes/batchedWrites.ts | batched-writes/reference-to-a-shrunk-position | sequential | outside
scenes/batchedWrites.ts | batched-writes/reference-to-a-shrunk-position | batch | outside
scenes/batchedWrites.ts | batched-writes/reset-barrier-revives-a-removed-reference | sequential | outside
scenes/batchedWrites.ts | batched-writes/reset-barrier-revives-a-removed-reference | batch | outside
scenes/batchedWrites.ts | batched-writes/reset-barrier-loads-the-cut-snapshot | sequential | outside
scenes/batchedWrites.ts | batched-writes/reset-barrier-loads-the-cut-snapshot | batch | outside
scenes/batchedWrites.ts | batched-writes/regrown-list-aligns-the-load-snapshot | sequential | outside
scenes/batchedWrites.ts | batched-writes/regrown-list-aligns-the-load-snapshot | batch | outside
scenes/batchedWrites.ts | batched-writes/merge-replaces-an-array-of-objects | sequential | same
scenes/batchedWrites.ts | batched-writes/merge-replaces-an-array-of-objects | batch | same
scenes/batchedWrites.ts | batched-writes/merge-reads-a-non-enumerable-declared-key | sequential | outside
scenes/batchedWrites.ts | batched-writes/merge-reads-a-non-enumerable-declared-key | batch | outside
scenes/batchedWrites.ts | batched-writes/null-host-released-by-a-union-child | sequential | same
scenes/batchedWrites.ts | batched-writes/null-host-released-by-a-union-child | batch | same
scenes/batchedWrites.ts | batched-writes/null-host-kept-by-an-inactive-candidate-merge | sequential | differs
scenes/batchedWrites.ts | batched-writes/null-host-kept-by-an-inactive-candidate-merge | batch | differs
scenes/batchedWrites.ts | batched-writes/context-change-after-marks | sequential | same
scenes/batchedWrites.ts | batched-writes/context-change-after-marks | batch | outside
scenes/batchedWrites.ts | batched-writes/out-of-range-remove-in-a-batch | sequential | differs
scenes/batchedWrites.ts | batched-writes/out-of-range-remove-in-a-batch | batch | differs
scenes/batchedWrites.ts | batched-writes/out-of-range-remove-in-a-batch | fresh | differs
scenes/batchedWrites.ts | batched-writes/find-sees-the-last-commit | batch | same
scenes/childConsistency.ts | child-consistency/if-turned-off-two-levels-up | sequential | outside
scenes/childConsistency.ts | child-consistency/if-turned-off-two-levels-up | fresh | outside
scenes/childConsistency.ts | child-consistency/omit-empty-two-levels-below-gate | sequential | outside
scenes/childConsistency.ts | child-consistency/omit-empty-two-levels-below-gate | fresh | outside
scenes/derivedOrder.ts | derived-order/chain-reads-round-start-value | sequential | same
scenes/derivedOrder.ts | derived-order/chain-reads-round-start-value | fresh | same
scenes/derivedOrder.ts | derived-order/shape-decided-by-stale-derived | sequential | same
scenes/derivedOrder.ts | derived-order/chain-through-an-aliased-template | sequential | outside
scenes/derivedOrder.ts | derived-order/rule-dropped-by-a-later-pass | sequential | same
scenes/derivedOrder.ts | derived-order/rule-dropped-by-a-later-pass | fresh | same
scenes/eventRules.ts | event-rules/same-value-reset-fires-once | sequential | same
scenes/eventRules.ts | event-rules/inject-from-a-middle-pass-node | sequential | same
scenes/eventRules.ts | event-rules/inject-from-a-middle-pass-node | fresh | same
scenes/eventRules.ts | event-rules/unset-on-stale-derived | sequential | unset | same
scenes/eventRules.ts | event-rules/unset-on-stale-derived | fresh | unset | same
scenes/eventRules.ts | event-rules/inject-from-a-revived-node | sequential | same
scenes/eventRules.ts | event-rules/inject-source-cleared-in-same-settlement | sequential | unset | differs
scenes/eventRules.ts | event-rules/inject-source-cleared-in-same-settlement | fresh | unset | differs
scenes/fills.ts | fills/default-chosen-by-a-filled-default | sequential | same
scenes/fills.ts | fills/default-chosen-by-a-filled-default | fresh | same
scenes/fills.ts | fills/chain-of-gated-defaults | sequential | same
scenes/fills.ts | fills/chain-of-gated-defaults | fresh | same
scenes/fills.ts | fills/default-chosen-by-its-own-value | sequential | same
scenes/itemGates.ts | item-gates/nested-item-takes-own-branch | sequential | outside
scenes/itemGates.ts | item-gates/nested-item-takes-own-branch | fresh | outside
scenes/itemGates.ts | item-gates/outer-item-declares-on-its-children | sequential | outside
scenes/itemGates.ts | item-gates/outer-item-declares-on-its-children | fresh | outside
scenes/itemGates.ts | item-gates/outer-item-declares-at-depth-two | sequential | outside
scenes/itemGates.ts | item-gates/outer-item-declares-at-depth-two | fresh | outside
scenes/itemGates.ts | item-gates/active-fragment-declares-at-depth-two | sequential | outside
scenes/itemGates.ts | item-gates/active-fragment-declares-at-depth-two | fresh | outside
scenes/itemGates.ts | item-gates/item-level-if-on-the-item-itself | sequential | outside
scenes/refresh.ts | refresh/typed-value-cleared-by-unset-rule | sequential | unset | differs
scenes/refresh.ts | refresh/narrowed-union-input-keeps-typed-text | sequential | outside
scenes/settlement.ts | settlement/derived-null-satisfies-if-at-load | sequential | outside
scenes/settlement.ts | settlement/derived-null-satisfies-if-at-load | fresh | outside
scenes/settlement.ts | settlement/stale-derived-satisfies-gate-on-write | sequential | same
scenes/settlement.ts | settlement/stale-derived-satisfies-gate-on-write | fresh | same
scenes/settlement.ts | settlement/gate-reads-before-default-fill | sequential | same
scenes/settlement.ts | settlement/gate-reads-before-default-fill | fresh | same
scenes/settlement.ts | settlement/gate-reads-later-gated-sibling-as-absent | sequential | same
scenes/settlement.ts | settlement/gate-reads-later-gated-sibling-as-absent | fresh | same
scenes/settlement.ts | settlement/stale-derived-switches-on-a-loop | sequential | same
scenes/settlement.ts | settlement/stale-derived-switches-on-a-loop | fresh | same
scenes/settlement.ts | settlement/root-gate-reads-value-derived-in-same-pass | sequential | same
scenes/settlement.ts | settlement/root-gate-reads-value-derived-in-same-pass | fresh | same
scenes/settlement.ts | settlement/value-rule-write-to-middle-pass-node | sequential | unset | same
scenes/settlement.ts | settlement/derived-write-to-middle-pass-node | sequential | same
scenes/settlement.ts | settlement/item-gate-reads-later-gated-sibling-as-absent | sequential | same
scenes/settlement.ts | settlement/item-gate-reads-later-gated-sibling-as-absent | fresh | same
scenes/settlement.ts | settlement/child-gate-reads-a-primed-out-sibling | sequential | same
scenes/settlement.ts | settlement/child-gate-reads-a-primed-out-sibling | fresh | same
scenes/settlement.ts | settlement/presence-gate-reads-union-before-typing | sequential | same
scenes/settlement.ts | settlement/presence-gate-reads-union-before-typing | fresh | same
scenes/settlement.ts | settlement/root-gate-reads-grandchild-a-later-sibling-admits | sequential | same
scenes/settlement.ts | settlement/root-gate-reads-grandchild-a-later-sibling-admits | fresh | same
scenes/settlement.ts | settlement/root-gate-throws-on-a-grandchild-a-later-sibling-admits | sequential | outside
scenes/settlement.ts | settlement/root-gate-throws-on-a-grandchild-a-later-sibling-admits-f-b-sub | sequential | outside
scenes/settlement.ts | settlement/root-gate-throws-on-a-grandchild-a-later-sibling-admits-sub-f-b | sequential | outside
scenes/settlement.ts | settlement/root-gate-throws-on-a-grandchild-a-later-sibling-admits-sub-b-f | sequential | outside
scenes/settlement.ts | settlement/root-gate-throws-on-a-grandchild-a-later-sibling-admits-b-f-sub | sequential | outside
scenes/settlement.ts | settlement/root-gate-throws-on-a-grandchild-a-later-sibling-admits-b-sub-f | sequential | outside
scenes/settlement.ts | settlement/root-gate-throws-on-a-grandchild-a-later-sibling-admits-gate-before-type | sequential | outside
scenes/settlement.ts | settlement/root-gate-throws-on-a-grandchild-a-later-sibling-admits-f-b-sub-gate-before-type | sequential | outside
scenes/settlement.ts | settlement/root-gate-throws-on-a-grandchild-a-later-sibling-admits-sub-f-b-gate-before-type | sequential | outside
scenes/settlement.ts | settlement/root-gate-throws-on-a-grandchild-a-later-sibling-admits-sub-b-f-gate-before-type | sequential | outside
scenes/settlement.ts | settlement/root-gate-throws-on-a-grandchild-a-later-sibling-admits-b-f-sub-gate-before-type | sequential | outside
scenes/settlement.ts | settlement/root-gate-throws-on-a-grandchild-a-later-sibling-admits-b-sub-f-gate-before-type | sequential | outside
scenes/settlement.ts | settlement/root-gate-throws-on-a-grandchild-a-later-sibling-admits-type-before-gate | sequential | outside
scenes/settlement.ts | settlement/root-gate-throws-on-a-grandchild-a-later-sibling-admits-f-b-sub-type-before-gate | sequential | outside
scenes/settlement.ts | settlement/root-gate-throws-on-a-grandchild-a-later-sibling-admits-sub-f-b-type-before-gate | sequential | outside
scenes/settlement.ts | settlement/root-gate-throws-on-a-grandchild-a-later-sibling-admits-sub-b-f-type-before-gate | sequential | outside
scenes/settlement.ts | settlement/root-gate-throws-on-a-grandchild-a-later-sibling-admits-b-f-sub-type-before-gate | sequential | outside
scenes/settlement.ts | settlement/root-gate-throws-on-a-grandchild-a-later-sibling-admits-b-sub-f-type-before-gate | sequential | outside
scenes/settlement.ts | settlement/root-gate-throws-when-the-grandchild-stays-absent | sequential | outside
scenes/settlement.ts | settlement/derived-reevaluates-successfully-after-a-default | sequential | outside
scenes/supportLimits.ts | support-limits/embedded-draft-changes-identifier-key | sequential | outside
scenes/supportLimits.ts | support-limits/field-flips-its-own-presence | sequential | error differs
scenes/supportLimits.ts | support-limits/error-names-the-loop-participants | sequential | error as expected
scenes/supportLimits.ts | support-limits/self-reader-through-a-derived-copy | sequential | error differs
scenes/supportLimits.ts | support-limits/conditions-that-negate-each-other | sequential | error differs
scenes/supportLimits.ts | support-limits/even-ring-of-typing-gates | sequential | error differs
scenes/unionReading.ts | union-reading/direct-self-reader | sequential | same
scenes/unionReading.ts | union-reading/direct-self-reader | fresh | same
scenes/unionReading.ts | union-reading/self-reader-switched-off-and-on | sequential | same
scenes/unionReading.ts | union-reading/self-reader-switched-off-and-on | fresh | same
scenes/unionReading.ts | union-reading/second-presented-change-in-one-settlement | sequential | differs
scenes/unionReading.ts | union-reading/second-presented-change-in-one-settlement | fresh | same
scenes/validationRouting.ts | validation-routing/recursive-item-branch-errors | sequential | outside
scenes/validationRouting.ts | validation-routing/alias-chain-branch-errors | sequential | outside
scenes/validationRouting.ts | validation-routing/reference-target-holding-a-reference | sequential | outside
scenes/validationRouting.ts | validation-routing/root-union-repeated-by-nested-items | sequential | outside
scenes/validationRouting.ts | validation-routing/two-unions-fit-a-separately-compiled-location | sequential | outside
scenes/validationRouting.ts | validation-routing/false-union-branch-without-fragment | sequential | outside
scenes/validationRouting.ts | validation-routing/false-property-names-in-unselected-reference | sequential | outside
`
  .trim()
  .split('\n');
