/**
 * Expected comparison classes in authored catalogue order. `differs` marks a scene whose expectation follows a decision
 * that the step reference, which keeps the former rules, does not implement.
 */
export const expectedClasses = `
requirements/budgetErrors.ts | support-limits/field-flips-its-own-presence | sequential | error as expected
requirements/budgetErrors.ts | support-limits/error-names-the-loop-participants | sequential | error as expected
requirements/budgetErrors.ts | budget/loop-error-omits-dependent-reader | sequential | error as expected
requirements/budgetErrors.ts | budget/growing-derived-loop-exhausts-solve-budget | sequential | error differs
requirements/budgetErrors.ts | budget/derived-loop-reports-iterations-and-participants | sequential | outside
requirements/budgetErrors.ts | support-limits/conditions-that-negate-each-other | sequential | error as expected
requirements/budgetErrors.ts | support-limits/even-ring-of-typing-gates | sequential | error as expected
requirements/chainLengths.ts | chain-lengths/gate-26-settles | sequential | same
requirements/chainLengths.ts | chain-lengths/gate-65-settles | sequential | same
requirements/chainLengths.ts | chain-lengths/default-26-settles | sequential | same
requirements/chainLengths.ts | chain-lengths/default-65-settles | sequential | same
requirements/chainLengths.ts | chain-lengths/derived-26-settles | sequential | same
requirements/chainLengths.ts | chain-lengths/derived-65-settles | sequential | same
requirements/chainLengths.ts | chain-lengths/mixed-26-settles | sequential | same
requirements/chainLengths.ts | chain-lengths/mixed-26-settles | fresh | same
requirements/chainLengths.ts | chain-lengths/mixed-65-settles | sequential | same
requirements/chainLengths.ts | chain-lengths/mixed-65-settles | fresh | same
requirements/defaultChoices.ts | fills/default-chosen-by-a-filled-default | sequential | same
requirements/defaultChoices.ts | fills/default-chosen-by-a-filled-default | fresh | same
requirements/defaultChoices.ts | settlement/root-gate-reads-value-derived-in-same-pass | sequential | same
requirements/defaultChoices.ts | settlement/root-gate-reads-value-derived-in-same-pass | fresh | same
requirements/defaultChoices.ts | defaults/selected-ancestor-fills-before-child | sequential | differs
requirements/defaultsAfterWholeWrites.ts | defaults/derived-array-omission-keeps-item-default | sequential | same
requirements/defaultsAfterWholeWrites.ts | defaults/derived-object-omission-keeps-child-default | sequential | same
requirements/eventRuleChains.ts | event-rules/injections-restore-readings-for-six-stages | sequential | same
requirements/eventRuleChains.ts | event-rules/sixty-five-injection-hops-feed-derived-sum | sequential | same
requirements/eventRuleChains.ts | defaults/self-reading-default-uses-long-chain-result | sequential | same
requirements/eventRuleChains.ts | derived-order/reverse-written-chain-keeps-clear-inactive | sequential | same
requirements/intermediateEffects.ts | settlement/derived-null-satisfies-if-at-load | sequential | same
requirements/intermediateEffects.ts | settlement/derived-null-satisfies-if-at-load | fresh | same
requirements/intermediateEffects.ts | settlement/stale-derived-satisfies-gate-on-write | sequential | same
requirements/intermediateEffects.ts | settlement/stale-derived-satisfies-gate-on-write | fresh | same
requirements/intermediateEffects.ts | settlement/gate-reads-before-default-fill | sequential | same
requirements/intermediateEffects.ts | settlement/gate-reads-before-default-fill | fresh | same
requirements/intermediateEffects.ts | settlement/gate-reads-later-gated-sibling-as-absent | sequential | same
requirements/intermediateEffects.ts | settlement/gate-reads-later-gated-sibling-as-absent | fresh | same
requirements/intermediateEffects.ts | settlement/item-gate-reads-later-gated-sibling-as-absent | sequential | same
requirements/intermediateEffects.ts | settlement/item-gate-reads-later-gated-sibling-as-absent | fresh | same
requirements/intermediateEffects.ts | settlement/stale-derived-switches-on-a-loop | sequential | same
requirements/intermediateEffects.ts | settlement/stale-derived-switches-on-a-loop | fresh | same
requirements/intermediateEffects.ts | derived-order/chain-reads-round-start-value | sequential | same
requirements/intermediateEffects.ts | derived-order/chain-reads-round-start-value | fresh | same
requirements/intermediateEffects.ts | event-rules/inject-from-a-middle-pass-node | sequential | same
requirements/intermediateEffects.ts | event-rules/inject-from-a-middle-pass-node | fresh | same
requirements/intermediateEffects.ts | event-rules/same-value-reset-fires-once | sequential | same
requirements/intermediateEffects.ts | settlement/value-rule-write-to-middle-pass-node | sequential | differs
requirements/intermediateEffects.ts | derived-order/restored-dependency-recalculates-edited-field | sequential | same
requirements/intermediateEffects.ts | event-rules/fill-triggers-clear-before-injection-replacement | sequential | same
requirements/intermediateEffects.ts | departure/injection-exit-keeps-source-until-return | sequential | same
requirements/lateWriters.ts | defaults/withdrawing-ancestor-prevents-child-fill | sequential | same
requirements/lateWriters.ts | gates/appearing-injection-keeps-alarm-absent | sequential | same
requirements/lateWriters.ts | derived-order/late-injection-recalculates-edited-target | sequential | same
requirements/leaveAndReturn.ts | defaults/returning-child-keeps-its-first-default | sequential | same
requirements/leaveAndReturn.ts | event-rules/mid-settlement-return-does-not-refire-handler | sequential | same
requirements/parentChildDefaults.ts | defaults/partial-ancestor-default-fills-before-child-defaults | sequential | differs
requirements/parentChildDefaults.ts | defaults/absent-object-selects-ancestor-default | sequential | differs
requirements/parentChildDefaults.ts | defaults/derived-array-creates-item-that-takes-default | sequential | same
requirements/parentChildDefaults.ts | defaults/derived-child-reads-object-default | sequential | same
requirements/parentChildDefaults.ts | defaults/derived-child-reads-object-default | fresh | same
requirements/parentChildDefaults.ts | defaults/sibling-selects-object-default-before-derived-child | sequential | same
requirements/parentChildDefaults.ts | defaults/sibling-selects-object-default-before-derived-child | fresh | same
requirements/parentChildDefaults.ts | defaults/entering-object-fills-before-derived-child | sequential | same
requirements/parentChildDefaults.ts | defaults/entering-object-fills-before-derived-child | fresh | same
requirements/parentChildDefaults.ts | defaults/pushed-item-fills-before-derived-child | sequential | same
requirements/parentChildDefaults.ts | defaults/pushed-item-fills-before-derived-child | fresh | same
requirements/parentChildDefaults.ts | defaults/derived-grandchild-reads-object-default | sequential | same
requirements/parentChildDefaults.ts | defaults/derived-grandchild-reads-object-default | fresh | same
requirements/parentChildDefaults.ts | defaults/object-fills-before-child-reading-outside | sequential | same
requirements/parentChildDefaults.ts | defaults/object-fills-before-child-reading-outside | fresh | same
requirements/parentChildDefaults.ts | defaults/child-injects-from-object-default | sequential | same
requirements/parentChildDefaults.ts | defaults/child-injects-from-object-default | fresh | same
requirements/rankAcrossWaves.ts | layer-rank/later-ancestor-injection-overwrites-derived-leaf | sequential | same
requirements/rewrittenDerivedTargets.ts | derived-order/parent-overwrite-recalculates-child | sequential | same
requirements/rewrittenDerivedTargets.ts | derived-order/parent-overwrite-recalculates-child | fresh | same
requirements/ruleKindOrder.ts | event-rules/derived-created-item-injects-into-its-reader | sequential | same
requirements/ruleKindOrder.ts | event-rules/injection-reaches-shaped-item-and-branch | sequential | same
requirements/ruleKindOrder.ts | event-rules/derived-source-routes-injection-and-clear | sequential | same
requirements/ruleKindOrder.ts | event-rules/injection-writes-into-derived-selected-branch | sequential | same
requirements/ruleKindOrder.ts | event-rules/later-injection-replaces-cleared-value | sequential | same
requirements/ruleKindOrder.ts | event-rules/injection-survives-derived-branch-switch | sequential | same
requirements/ruleKindOrder.ts | defaults/final-target-takes-default-after-transient-injection | sequential | same
requirements/ruleKindOrder.ts | event-rules/injection-replaces-value-cleared-in-same-operation | sequential | same
requirements/sharedItemDeclarations.ts | derived-order/item-injection-recalculates-sibling | sequential | same
requirements/stagedRules.ts | derived-order/temporarily-absent-field-keeps-reader-result | sequential | differs
requirements/stagedRules.ts | event-rules/first-injection-target-rebinds-second-target | sequential | same
requirements/stagedRules.ts | derived-order/shortened-chain-still-runs-surviving-rule | sequential | same
requirements/stagedRules.ts | budget/deferred-rule-stops-recursive-defaults | sequential | same
requirements/termination.ts | settlement/branch-injection-feedback-settles | sequential | same
requirements/termination.ts | settlement/derived-cycle-with-recreated-handler-settles | sequential | same
requirements/termination.ts | settlement/linked-derived-cycles-settle | sequential | same
requirements/termination.ts | budget/self-appending-item-injection-exhausts-budget | sequential | error differs
requirements/termination.ts | budget/recursive-default-expansion-exhausts-budget | sequential | error as expected
requirements/termination.ts | budget/injection-moving-trigger-exhausts-budget | sequential | error differs
requirements/termination.ts | budget/moving-default-trigger-exhausts-injection-budget | sequential | error differs
requirements/termination.ts | derived-order/settling-cycle-recalculates-edited-target | sequential | same
requirements/termination.ts | settlement/child-selected-ancestor-default-must-terminate | sequential | differs
requirements/termination.ts | settlement/self-reading-default-in-derived-chain-must-terminate | sequential | differs
requirements/termination.ts | event-rules/presence-cycle-injects-before-field-leaves | sequential | same
requirements/termination.ts | settlement/created-injection-resolves-cycle-and-recalculates-reader | sequential | same
requirements/termination.ts | event-rules/appearing-injection-closes-its-own-gate | sequential | same
requirements/undeterminedCandidates.ts | settlement/child-gate-reads-a-primed-out-sibling | sequential | same
requirements/undeterminedCandidates.ts | settlement/child-gate-reads-a-primed-out-sibling | fresh | same
requirements/undeterminedCandidates.ts | settlement/derived-write-to-middle-pass-node | sequential | same
scenes/batchedWrites.ts | batched-writes/untouched-union-keeps-its-value | sequential | same
scenes/batchedWrites.ts | batched-writes/untouched-union-keeps-its-value | batch | same
scenes/batchedWrites.ts | batched-writes/untouched-omit-empty-item | sequential | same
scenes/batchedWrites.ts | batched-writes/untouched-omit-empty-item | batch | same
scenes/batchedWrites.ts | batched-writes/untouched-nullable-item-without-value | sequential | same
scenes/batchedWrites.ts | batched-writes/untouched-nullable-item-without-value | batch | same
scenes/batchedWrites.ts | batched-writes/untouched-trailing-empty-items | sequential | differs
scenes/batchedWrites.ts | batched-writes/untouched-trailing-empty-items | batch | differs
scenes/batchedWrites.ts | batched-writes/write-into-a-position-the-output-omits | sequential | differs
scenes/batchedWrites.ts | batched-writes/write-into-a-position-the-output-omits | batch | differs
scenes/batchedWrites.ts | batched-writes/reference-to-a-shrunk-position | sequential | same
scenes/batchedWrites.ts | batched-writes/reference-to-a-shrunk-position | batch | same
scenes/batchedWrites.ts | batched-writes/reset-barrier-revives-a-removed-reference | sequential | same
scenes/batchedWrites.ts | batched-writes/reset-barrier-revives-a-removed-reference | batch | same
scenes/batchedWrites.ts | batched-writes/reset-barrier-loads-the-cut-snapshot | sequential | same
scenes/batchedWrites.ts | batched-writes/reset-barrier-loads-the-cut-snapshot | batch | same
scenes/batchedWrites.ts | batched-writes/regrown-list-aligns-the-load-snapshot | sequential | same
scenes/batchedWrites.ts | batched-writes/regrown-list-aligns-the-load-snapshot | batch | same
scenes/batchedWrites.ts | batched-writes/merge-replaces-an-array-of-objects | sequential | same
scenes/batchedWrites.ts | batched-writes/merge-replaces-an-array-of-objects | batch | same
scenes/batchedWrites.ts | batched-writes/merge-reads-a-non-enumerable-declared-key | sequential | same
scenes/batchedWrites.ts | batched-writes/merge-reads-a-non-enumerable-declared-key | batch | same
scenes/batchedWrites.ts | batched-writes/null-host-released-by-a-union-child | sequential | same
scenes/batchedWrites.ts | batched-writes/null-host-released-by-a-union-child | batch | same
scenes/batchedWrites.ts | batched-writes/null-host-kept-by-an-inactive-candidate-merge | sequential | same
scenes/batchedWrites.ts | batched-writes/null-host-kept-by-an-inactive-candidate-merge | batch | same
scenes/batchedWrites.ts | batched-writes/context-change-after-marks | sequential | same
scenes/batchedWrites.ts | batched-writes/context-change-after-marks | batch | same
scenes/batchedWrites.ts | batched-writes/out-of-range-remove-in-a-batch | sequential | differs
scenes/batchedWrites.ts | batched-writes/out-of-range-remove-in-a-batch | batch | differs
scenes/batchedWrites.ts | batched-writes/out-of-range-remove-in-a-batch | fresh | differs
scenes/batchedWrites.ts | batched-writes/find-sees-the-last-commit | batch | same
scenes/childConsistency.ts | child-consistency/if-turned-off-two-levels-up | sequential | outside
scenes/childConsistency.ts | child-consistency/if-turned-off-two-levels-up | fresh | outside
scenes/childConsistency.ts | child-consistency/omit-empty-two-levels-below-gate | sequential | differs
scenes/childConsistency.ts | child-consistency/omit-empty-two-levels-loaded-empty | sequential | same
scenes/derivedOrder.ts | derived-order/chain-reads-round-start-value | sequential | same
scenes/derivedOrder.ts | derived-order/chain-reads-round-start-value | fresh | same
scenes/derivedOrder.ts | derived-order/shape-decided-by-stale-derived | sequential | same
scenes/derivedOrder.ts | derived-order/chain-through-an-aliased-template | sequential | same
scenes/derivedOrder.ts | derived-order/rule-dropped-by-a-later-pass | sequential | same
scenes/derivedOrder.ts | derived-order/rule-dropped-by-a-later-pass | fresh | same
scenes/eventRules.ts | event-rules/same-value-reset-fires-once | sequential | same
scenes/eventRules.ts | event-rules/reset-to-a-converted-value-fires-once | sequential | same
scenes/eventRules.ts | event-rules/inject-from-a-middle-pass-node | sequential | same
scenes/eventRules.ts | event-rules/inject-from-a-middle-pass-node | fresh | same
scenes/eventRules.ts | event-rules/unset-on-stale-derived | sequential | same
scenes/eventRules.ts | event-rules/unset-on-stale-derived | fresh | same
scenes/eventRules.ts | event-rules/inject-from-a-revived-node | sequential | same
scenes/eventRules.ts | event-rules/inject-source-cleared-in-same-settlement | sequential | same
scenes/eventRules.ts | event-rules/inject-source-cleared-in-same-settlement | fresh | same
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
scenes/refresh.ts | refresh/typed-value-cleared-by-unset-rule | sequential | same
scenes/refresh.ts | refresh/narrowed-union-input-keeps-typed-text | sequential | same
scenes/settlement.ts | settlement/derived-null-satisfies-if-at-load | sequential | same
scenes/settlement.ts | settlement/derived-null-satisfies-if-at-load | fresh | same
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
scenes/settlement.ts | settlement/value-rule-write-to-middle-pass-node | sequential | differs
scenes/settlement.ts | settlement/derived-write-to-middle-pass-node | sequential | same
scenes/settlement.ts | settlement/item-gate-reads-later-gated-sibling-as-absent | sequential | same
scenes/settlement.ts | settlement/item-gate-reads-later-gated-sibling-as-absent | fresh | same
scenes/settlement.ts | settlement/child-gate-reads-a-primed-out-sibling | sequential | same
scenes/settlement.ts | settlement/child-gate-reads-a-primed-out-sibling | fresh | same
scenes/settlement.ts | settlement/presence-gate-reads-union-before-typing | sequential | same
scenes/settlement.ts | settlement/presence-gate-reads-union-before-typing | fresh | same
scenes/settlement.ts | settlement/root-gate-reads-grandchild-a-later-sibling-admits | sequential | same
scenes/settlement.ts | settlement/root-gate-reads-grandchild-a-later-sibling-admits | fresh | same
scenes/settlement.ts | settlement/root-gate-throws-on-a-grandchild-a-later-sibling-admits | sequential | same
scenes/settlement.ts | settlement/root-gate-throws-on-a-grandchild-a-later-sibling-admits-f-b-sub | sequential | same
scenes/settlement.ts | settlement/root-gate-throws-on-a-grandchild-a-later-sibling-admits-sub-f-b | sequential | same
scenes/settlement.ts | settlement/root-gate-throws-on-a-grandchild-a-later-sibling-admits-sub-b-f | sequential | same
scenes/settlement.ts | settlement/root-gate-throws-on-a-grandchild-a-later-sibling-admits-b-f-sub | sequential | same
scenes/settlement.ts | settlement/root-gate-throws-on-a-grandchild-a-later-sibling-admits-b-sub-f | sequential | same
scenes/settlement.ts | settlement/root-gate-throws-on-a-grandchild-a-later-sibling-admits-gate-before-type | sequential | same
scenes/settlement.ts | settlement/root-gate-throws-on-a-grandchild-a-later-sibling-admits-f-b-sub-gate-before-type | sequential | same
scenes/settlement.ts | settlement/root-gate-throws-on-a-grandchild-a-later-sibling-admits-sub-f-b-gate-before-type | sequential | same
scenes/settlement.ts | settlement/root-gate-throws-on-a-grandchild-a-later-sibling-admits-sub-b-f-gate-before-type | sequential | same
scenes/settlement.ts | settlement/root-gate-throws-on-a-grandchild-a-later-sibling-admits-b-f-sub-gate-before-type | sequential | same
scenes/settlement.ts | settlement/root-gate-throws-on-a-grandchild-a-later-sibling-admits-b-sub-f-gate-before-type | sequential | same
scenes/settlement.ts | settlement/root-gate-throws-on-a-grandchild-a-later-sibling-admits-type-before-gate | sequential | same
scenes/settlement.ts | settlement/root-gate-throws-on-a-grandchild-a-later-sibling-admits-f-b-sub-type-before-gate | sequential | same
scenes/settlement.ts | settlement/root-gate-throws-on-a-grandchild-a-later-sibling-admits-sub-f-b-type-before-gate | sequential | same
scenes/settlement.ts | settlement/root-gate-throws-on-a-grandchild-a-later-sibling-admits-sub-b-f-type-before-gate | sequential | same
scenes/settlement.ts | settlement/root-gate-throws-on-a-grandchild-a-later-sibling-admits-b-f-sub-type-before-gate | sequential | same
scenes/settlement.ts | settlement/root-gate-throws-on-a-grandchild-a-later-sibling-admits-b-sub-f-type-before-gate | sequential | same
scenes/settlement.ts | settlement/root-gate-throws-when-the-grandchild-stays-absent | sequential | error as expected
scenes/settlement.ts | settlement/derived-reevaluates-successfully-after-a-default | sequential | same
scenes/supportLimits.ts | support-limits/embedded-draft-changes-identifier-key | sequential | outside
scenes/supportLimits.ts | support-limits/field-flips-its-own-presence | sequential | error as expected
scenes/supportLimits.ts | support-limits/error-names-the-loop-participants | sequential | error as expected
scenes/supportLimits.ts | support-limits/self-reader-through-a-derived-copy | sequential | error as expected
scenes/supportLimits.ts | support-limits/conditions-that-negate-each-other | sequential | error as expected
scenes/supportLimits.ts | support-limits/even-ring-of-typing-gates | sequential | error as expected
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
scenarios/array | array.extra-becomes-node | sequential | same
scenarios/array | array.extras-tail | sequential | same
`
  .trim()
  .split('\n');
