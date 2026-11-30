import { afterEach, describe, expect, it } from 'vitest';

import { ajvConditionProvider } from '../../__tests__/step-reference/ajvConditionProvider';
import { engineModes } from '../../utils/cache/engineModes';
import { gateSelectionCases } from './fixtures/gateSelectionCases';
import { gateTableCases } from './fixtures/gateTableCases';
import { runOnStepReference } from './fixtures/runOnStepReference';
import { runGateSelectionCase } from './helpers/runGateSelectionCase';
import { withoutGateVisits } from './helpers/withoutGateVisits';

/** Modes are test-owned; restore before another tree is analyzed. */
const modes = {
  wheel: engineModes.gateWheel,
  selection: engineModes.gateSelection,
};
afterEach(() => {
  engineModes.setMode('gateWheel', modes.wheel);
  engineModes.setMode('gateSelection', modes.selection);
});

/** One observation of `runGateSelectionCase`, read only for its failure and its root's stored values. */
type Observation = {
  failure: unknown;
  nodes: { path: string; storedValue: unknown }[];
};

/**
 * Histories whose gate reads the context function the runner sets on the runtime by hand; the reference never receives
 * that context, so their table and verify selections are compared with the unselected selection on the engine alone.
 */
const handSetContextCases = [
  'pending throwing exit followed by derived discriminator transition',
  'unrecognized loose equality, context, dynamic calls and literal dependency text',
];

/**
 * Replay a gate history under the table and verify selection modes against the unselected mode of the engine.
 * @param fixture - Schema, input and writes of the history
 */
const replayAgainstUnselected = (
  fixture: (typeof gateSelectionCases)[number],
) => {
  engineModes.setMode('gateWheel', 'skip');
  const expected = runGateSelectionCase(fixture, () => {
    engineModes.setMode('gateSelection', 'off');
  });
  for (const selected of ['table', 'verify'] as const)
    expect(
      withoutGateVisits(
        runGateSelectionCase(fixture, () => {
          engineModes.setMode('gateSelection', selected);
        }),
      ),
    ).toEqual(withoutGateVisits(expected));
};

/**
 * Replay a gate history under the table and verify selection modes, each on the reference.
 * @param fixture - Schema, input and writes of the history
 * @returns The observations of the verify run
 */
const replayOnReference = (fixture: (typeof gateSelectionCases)[number]) => {
  engineModes.setMode('gateWheel', 'skip');
  let observations: Observation[] = [];
  for (const selected of ['table', 'verify'] as const)
    observations = runOnStepReference(
      fixture.schema,
      () =>
        runGateSelectionCase(fixture, () => {
          engineModes.setMode('gateSelection', selected);
        }) as Observation[],
      { switches: { conditionProvider: ajvConditionProvider() } },
    );
  return observations;
};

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
    if (handSetContextCases.includes(fixture.name))
      replayAgainstUnselected(fixture);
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
      expect(observations[1].failure).toContain('Derive budget exceeded');
    if (fixture.name.startsWith('converging revival')) {
      const final = observations[2];
      expect.soft(final.failure).toBeUndefined();
      expect
        .soft(final.nodes.find((node) => node.path === '')?.storedValue)
        .toEqual({ kind: 'b', pb: 'kept' });
    }
  });
});
