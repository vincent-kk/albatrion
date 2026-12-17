import { describe, expect, it } from 'vitest';

import { REQUIREMENT_FAMILIES } from '../../../__tests__/fixtures/requirements/requirementFamilies';

/**
 * The checked-in state of every line: `holds` (the scene reads the required readings), `open` (it reads today's
 * readings, which differ) and `undecided` (the required readings are not settled; it reads today's). A change that
 * makes a line hold moves it from `open` to `holds` here in the same commit as its scene.
 */
const LEDGER = {
  holds: [
    'support-limits/error-names-the-loop-participants',
    'budget/growing-derived-loop-exhausts-solve-budget',
    'budget/derived-loop-reports-iterations-and-participants',
    'budget/loop-error-omits-dependent-reader',
    'chain-lengths/mixed-26-settles',
    'chain-lengths/mixed-65-settles',
    'event-rules/sixty-five-injection-hops-feed-derived-sum',
    'chain-lengths/derived-26-settles',
    'chain-lengths/derived-65-settles',
    'defaults/self-reading-default-uses-long-chain-result',
    'derived-order/reverse-written-chain-keeps-clear-inactive',
    'event-rules/presence-cycle-injects-before-field-leaves',
    'settlement/created-injection-resolves-cycle-and-recalculates-reader',
    'event-rules/appearing-injection-closes-its-own-gate',
    'defaults/derived-child-reads-object-default',
    'defaults/sibling-selects-object-default-before-derived-child',
    'defaults/entering-object-fills-before-derived-child',
    'defaults/pushed-item-fills-before-derived-child',
    'defaults/derived-grandchild-reads-object-default',
    'defaults/object-fills-before-child-reading-outside',
    'defaults/child-injects-from-object-default',
    'defaults/selected-ancestor-fills-before-child',
    'defaults/partial-ancestor-default-fills-before-child-defaults',
    'defaults/absent-object-selects-ancestor-default',
    'event-rules/mid-settlement-return-does-not-refire-handler',
    'fills/default-chosen-by-a-filled-default',
    'budget/deferred-rule-stops-recursive-defaults',
    'chain-lengths/default-26-settles',
    'chain-lengths/default-65-settles',
    'settlement/derived-null-satisfies-if-at-load',
    'settlement/stale-derived-satisfies-gate-on-write',
    'settlement/gate-reads-later-gated-sibling-as-absent',
    'settlement/item-gate-reads-later-gated-sibling-as-absent',
    'settlement/stale-derived-switches-on-a-loop',
    'settlement/root-gate-reads-value-derived-in-same-pass',
    'event-rules/fill-triggers-clear-before-injection-replacement',
    'chain-lengths/gate-26-settles',
    'chain-lengths/gate-65-settles',
    'support-limits/field-flips-its-own-presence',
    'settlement/child-gate-reads-a-primed-out-sibling',
    'defaults/withdrawing-ancestor-prevents-child-fill',
    'gates/appearing-injection-keeps-alarm-absent',
    'event-rules/injection-reaches-shaped-item-and-branch',
    'event-rules/injection-writes-into-derived-selected-branch',
    'event-rules/injection-survives-derived-branch-switch',
    'defaults/returning-child-keeps-its-first-default',
    'defaults/derived-array-creates-item-that-takes-default',
    'settlement/branch-injection-feedback-settles',
    'settlement/derived-cycle-with-recreated-handler-settles',
    'settlement/linked-derived-cycles-settle',
    'budget/self-appending-item-injection-exhausts-budget',
    'budget/recursive-default-expansion-exhausts-budget',
    'budget/injection-moving-trigger-exhausts-budget',
    'budget/moving-default-trigger-exhausts-injection-budget',
    'defaults/derived-array-omission-keeps-item-default',
    'defaults/derived-object-omission-keeps-child-default',
    'derived-order/settling-cycle-recalculates-edited-target',
    'derived-order/chain-reads-round-start-value',
    'event-rules/inject-from-a-middle-pass-node',
    'event-rules/same-value-reset-fires-once',
    'settlement/value-rule-write-to-middle-pass-node',
    'derived-order/restored-dependency-recalculates-edited-field',
    'settlement/derived-write-to-middle-pass-node',
    'derived-order/late-injection-recalculates-edited-target',
    'departure/injection-exit-clears-source-before-return',
    'event-rules/derived-created-item-injects-into-its-reader',
    'event-rules/derived-source-routes-injection-and-clear',
    'event-rules/later-injection-replaces-cleared-value',
    'defaults/final-target-takes-default-after-transient-injection',
    'event-rules/injection-replaces-value-cleared-in-same-operation',
    'layer-rank/later-ancestor-injection-overwrites-derived-leaf',
    'event-rules/injections-restore-readings-for-six-stages',
    'derived-order/item-injection-recalculates-sibling',
    'derived-order/parent-overwrite-recalculates-child',
    'derived-order/temporarily-absent-field-keeps-reader-result',
    'derived-order/shortened-chain-still-runs-surviving-rule',
    'event-rules/first-injection-target-rebinds-second-target',
    'settlement/gate-reads-before-default-fill',
    'support-limits/conditions-that-negate-each-other',
    'support-limits/even-ring-of-typing-gates',
  ],
  open: [],
  undecided: [
    'settlement/child-selected-ancestor-default-must-terminate',
    'settlement/self-reading-default-in-derived-chain-must-terminate',
  ],
};

/** The sheet state of a scene's boundary state. */
const SHEET_STATE = {
  expected: 'holds',
  known: 'open',
  open: 'undecided',
} as const;

describe('settlement requirement ledger', () => {
  it('lists every line under the state its scene declares', () => {
    const recorded: Record<keyof typeof LEDGER, string[]> = {
      holds: [
        'chain-lengths/derived-26-settles',
        'chain-lengths/derived-65-settles',
        'defaults/self-reading-default-uses-long-chain-result',
        'derived-order/reverse-written-chain-keeps-clear-inactive',
        'event-rules/presence-cycle-injects-before-field-leaves',
        'settlement/created-injection-resolves-cycle-and-recalculates-reader',
        'event-rules/appearing-injection-closes-its-own-gate',
      ],
      open: [],
      undecided: [],
    };
    for (const { line, scene } of Object.values(REQUIREMENT_FAMILIES).flat())
      recorded[SHEET_STATE[scene.state]].push(line);
    for (const lines of Object.values(recorded)) lines.sort();
    expect(recorded).toEqual({
      holds: [
        'chain-lengths/derived-26-settles',
        'chain-lengths/derived-65-settles',
        'defaults/self-reading-default-uses-long-chain-result',
        'derived-order/reverse-written-chain-keeps-clear-inactive',
        'event-rules/presence-cycle-injects-before-field-leaves',
        'settlement/created-injection-resolves-cycle-and-recalculates-reader',
        'event-rules/appearing-injection-closes-its-own-gate',
        ...LEDGER.holds,
      ].sort(),
      open: [...LEDGER.open].sort(),
      undecided: [...LEDGER.undecided].sort(),
    });
  });

  it('gives every line and every scene one entry', () => {
    const entries = Object.values(REQUIREMENT_FAMILIES).flat();
    const lines = entries.map(({ line }) => line);
    const ids = entries.map(({ scene }) => scene.id);
    expect(
      lines.filter((line, index) => lines.indexOf(line) !== index),
    ).toEqual([]);
    expect(ids.filter((id, index) => ids.indexOf(id) !== index)).toEqual([]);
  });
});
