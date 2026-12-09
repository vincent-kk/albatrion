import { inspect } from 'node:util';
import { expect, it } from 'vitest';

import { spySettlement } from '../../differential-probe/engine/spySettlement';
import { runForm } from '../../differential-probe/runForm';
import {
  generateRejectedSourceForm,
  rejectedSourceSeeds,
} from '../fixtures/generateRejectedSourceForm';

it.each(rejectedSourceSeeds.filter((seed) => seed % 8 === 0))(
  'matches rejected sources for seeds beginning at %i',
  (start) => {
    for (const seed of rejectedSourceSeeds.slice(start, start + 8)) {
      const form = generateRejectedSourceForm(seed);
      const spies = spySettlement();
      try {
        const result = runForm(
          { ...form, compareReloadToReference: true },
          spies,
        );
        const first = result.differences[0];
        expect
          .soft(result.outside, 'seed ' + seed + ' reference support')
          .toBeUndefined();
        expect
          .soft(result.operations, 'seed ' + seed + ' boundaries')
          .toBe(form.operations.length + 1);
        expect
          .soft(
            first,
            'first difference ' +
              JSON.stringify({
                seed,
                operation: first?.operation,
                channel: first?.channel,
                path: first?.path,
                engine: inspect(first?.engine, {
                  compact: true,
                  breakLength: Infinity,
                  depth: null,
                }),
                reference: inspect(first?.reference, {
                  compact: true,
                  breakLength: Infinity,
                  depth: null,
                }),
                siblings: result.differences
                  .filter(
                    (difference) => first?.operation === difference.operation,
                  )
                  .map(({ channel, path }) => ({ channel, path })),
              }),
          )
          .toBeUndefined();
      } catch (error) {
        expect
          .soft(error, 'construction or replay for seed ' + seed)
          .toBeUndefined();
      } finally {
        spies.restore();
      }
    }
  },
);
