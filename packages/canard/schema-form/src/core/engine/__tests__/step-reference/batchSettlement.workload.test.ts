import { expect, it } from 'vitest';

import { generateForm } from './generateForm';
import { selectGeneratedSeeds } from './selectGeneratedSeeds';
import { step } from './step';

it.each([0, 60, 120, 180, 240, 300, 360])(
  'preserves every stored and solved reading across a batch for generated forms beginning at %i',
  (start) => {
    for (const seed of selectGeneratedSeeds(
      start,
      Math.min(start + 60, 380),
      (seed) => generateForm(seed).features,
    )) {
      const {
        schema,
        operations: [load, ...operations],
      } = generateForm(seed);
      const initial = step(schema, undefined, load.operation);
      const writes = operations.flatMap(({ operation }) =>
        'kind' in operation && operation.kind === 'batch'
          ? operation.writes
          : [operation],
      );
      const batch = step(schema, initial.state, { kind: 'batch', writes });
      const sequence = writes.reduce(
        (before, write) => step(schema, before.state, write),
        initial,
      );
      expect(batch.state, 'form ' + seed).toEqual(sequence.state);
      expect(batch.readings, 'form ' + seed).toEqual(sequence.readings);
    }
  },
);
