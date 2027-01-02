import { expect, it } from 'vitest';

import { wholeState } from './fixtures/stateReplay.setup';
import { generateForm } from './generateForm';
import { selectGeneratedSeeds } from './selectGeneratedSeeds';
import { step } from './step';
import type { State } from './types';

it.each([
  0, 25, 50, 75, 100, 125, 150, 175, 200, 225, 250, 275, 300, 325, 350, 375,
])('replays equal whole states for forms beginning at %i', (start) => {
  const seeds = selectGeneratedSeeds(
    start,
    Math.min(start + 25, 380),
    (seed) => [
      ...generateForm(seed).features,
      seed % 2 === 1
        ? 'undecided gates start live'
        : 'undecided gates start inactive',
    ],
  );
  for (const seed of seeds) {
    const { schema, operations } = generateForm(seed);
    const otherSchema = { type: 'object', ...schema };
    const switches = { undecidedDirectStartsLive: seed % 2 === 1 };
    const otherSwitches = { ...switches };
    let left: State | undefined;
    let right = step(
      otherSchema,
      undefined,
      {
        kind: 'load',
        value: {},
        context: { prior: seed + 1 },
      },
      otherSwitches,
    ).state;
    for (const [index, { operation }] of operations.entries()) {
      const message = 'form ' + seed + ', operation ' + index;
      if (left)
        expect(wholeState(schema, switches, left), message).toEqual(
          wholeState(otherSchema, otherSwitches, right),
        );
      const input =
        'kind' in operation && operation.kind === 'load'
          ? { ...operation, context: { epoch: seed } }
          : operation;
      const result = step(schema, left, input, switches);
      const replay = step(
        otherSchema,
        structuredClone(right),
        structuredClone(input),
        otherSwitches,
      );
      expect(replay, message).toEqual(result);
      left = result.state;
      right = replay.state;
    }
  }
});
