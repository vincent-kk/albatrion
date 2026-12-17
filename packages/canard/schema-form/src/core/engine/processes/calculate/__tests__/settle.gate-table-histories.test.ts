import { describe, expect, it } from 'vitest';

import { ajvConditionProvider } from '../../../__tests__/step-reference/ajvConditionProvider';
import type { GateEntryHistoryCase } from './fixtures/gateHistoryCases';
import { gateSelectionCases } from './fixtures/gateSelectionCases';
import { gateTableCases } from './fixtures/gateTableCases';
import { runOnStepReference } from './fixtures/runOnStepReference';
import { runGateHistory } from './helpers/runGateHistory';

/** One observation of `runGateHistory`, read only for its failure and its root's stored values. */
type Observation = {
  failure: unknown;
  nodes: { path: string; storedValue: unknown }[];
};

/**
 * Histories whose gate reads the context function the runner sets on the runtime by hand; the reference never receives
 * that context, so they run on the engine alone.
 */
const handSetContextCases = [
  'pending throwing exit followed by derived discriminator transition',
  'unrecognized loose equality, context, dynamic calls and literal dependency text',
];

/**
 * Replay a gate history on the reference.
 * @param fixture - Schema, input and writes of the history
 * @returns The observations of the run
 */
const replayOnReference = (fixture: GateEntryHistoryCase) =>
  runOnStepReference(
    fixture.schema,
    () => runGateHistory(fixture) as Observation[],
    { switches: { conditionProvider: ajvConditionProvider() } },
  );

// The removed tests compared the table and verify selections with the unselected mode; each now replays on the reference.
describe('gate table histories settle as the reference does', () => {
  it.each([
    gateSelectionCases[0],
    gateSelectionCases[1],
    gateSelectionCases[2],
    gateSelectionCases[3],
    gateSelectionCases[4],
    gateSelectionCases[5],
    gateSelectionCases[6],
    gateSelectionCases[7],
    gateSelectionCases[8],
    gateSelectionCases[9],
    gateSelectionCases[10],
    gateSelectionCases[11],
    gateSelectionCases[12],
    gateSelectionCases[13],
  ])('selection $name', (fixture) => {
    expect(gateSelectionCases).toHaveLength(14);
    if (handSetContextCases.includes(fixture.name)) runGateHistory(fixture);
    else replayOnReference(fixture);
  });

  it.each([
    gateTableCases[0],
    gateTableCases[1],
    gateTableCases[2],
    gateTableCases[3],
    gateTableCases[4],
    gateTableCases[5],
    gateTableCases[6],
    gateTableCases[7],
    gateTableCases[8],
    gateTableCases[9],
    gateTableCases[10],
  ])('table $name', (fixture) => {
    expect(gateTableCases).toHaveLength(11);
    const observations = replayOnReference(fixture);
    if (fixture.name.startsWith('revival p'))
      expect(observations[1].failure).toContain('Settlement budget exceeded');
    if (fixture.name.startsWith('converging revival')) {
      // A derived rule that reads its own field is a loop; the failed first solve publishes its diagnostic readings.
      const final = observations[2];
      expect.soft(final.failure).toContain('Settlement budget exceeded');
      expect
        .soft(final.nodes.find((node) => node.path === '')?.storedValue)
        .toEqual({ kind: 'a' });
    }
  });
});
