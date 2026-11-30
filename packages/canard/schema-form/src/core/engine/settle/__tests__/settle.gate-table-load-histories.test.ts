import { afterEach, describe, expect, it } from 'vitest';

import { ajvConditionProvider } from '../../__tests__/step-reference/ajvConditionProvider';
import { engineModes } from '../../utils/cache/engineModes';
import { gateTableLoadingCases } from './fixtures/gateTableLoadingCases';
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

/** One observation of `runGateSelectionCase`, read only for its failure and its root's emitted output. */
type Observation = {
  failure: unknown;
  nodes: { path: string; storedOutputValue: unknown }[];
};

/**
 * The root's emitted output in one observation.
 * @param observation - Observation after one settlement
 * @returns The output of the node at path `''`
 */
const rootOutput = (observation: Observation) =>
  observation.nodes.find((node) => node.path === '')?.storedOutputValue;

// The removed test compared the table and verify selections with the unselected mode and a golden; each load now replays on the reference.
describe('gate table load and reset histories settle as the reference does', () => {
  it.each([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14])(
    'load/reset fixture %i',
    (index) => {
      expect(gateTableLoadingCases).toHaveLength(15);
      const fixture = gateTableLoadingCases[index];
      engineModes.setMode('gateWheel', 'skip');
      engineModes.setMode('gateSelection', 'verify');
      const history = () => runGateSelectionCase(fixture) as Observation[];
      // `visible` is outside the reference: those histories keep the removed comparison with the unselected mode.
      const outside = JSON.stringify(fixture.schema).includes('"visible"');
      const observations = outside
        ? history()
        : runOnStepReference(fixture.schema, history, {
            switches: { conditionProvider: ajvConditionProvider() },
          });
      if (outside) {
        engineModes.setMode('gateSelection', 'off');
        expect(withoutGateVisits(observations)).toEqual(
          withoutGateVisits(history()),
        );
      }
      for (const observation of observations)
        expect(observation.failure, fixture.name).toBeUndefined();
      if (fixture.name === 'load initial output and default propagation')
        expect(rootOutput(observations[0])).toEqual({
          common: 'shared',
          kind: 'a',
          pa: 1,
        });
      if (
        fixture.name === 'load form reset preserves inactive explicit input' ||
        fixture.name ===
          'load reset default changes discriminator during transition'
      )
        expect(rootOutput(observations[1])).toEqual({
          common: 'shared',
          kind: 'b',
          pb: 2,
        });
      if (
        fixture.name ===
        'load discriminator subtree reset retains its mount source'
      )
        expect(rootOutput(observations[2])).toEqual({
          common: 'shared',
          kind: 'a',
          pa: 1,
        });
    },
  );
});
