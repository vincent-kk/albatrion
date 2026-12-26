import { expect, it } from 'vitest';

import { atOrBelow } from './atOrBelow';
import { generateClaimForm } from './claims/generateClaimForm';
import { runClaimForm } from './claims/runClaimForm';
import { isRecord } from './isRecord';
import { selectGeneratedSeeds } from './selectGeneratedSeeds';

/** Reloads with a saved checkpoint and a refill that sends another value to it. */
const savedCheckpoints: Readonly<Record<number, readonly number[]>> = {
  3: [3],
  29: [1, 2],
  39: [1, 2],
  41: [1, 2],
  47: [3, 4, 5],
  49: [3, 4, 5, 6],
  52: [1, 2],
  54: [1, 2],
  66: [3, 4, 5, 6],
  91: [1, 2],
  95: [1, 2],
  105: [1, 2],
  108: [3, 4, 5, 6, 7],
  111: [3],
  112: [1, 2],
  114: [4, 5],
  123: [3],
  140: [3, 4, 5, 6],
  155: [3, 4],
  161: [1, 2],
  164: [1, 2],
  178: [1, 2],
};

it.each([0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330, 360, 390])(
  'preserves reload values and explains declaration-order differences for forms beginning at %i',
  (start) => {
    const seeds = selectGeneratedSeeds(
      start,
      Math.min(start + 30, 420),
      (seed) => {
        const { features, reloadShape } = generateClaimForm(seed);
        return [
          ...(features ?? []),
          ...(reloadShape ? [reloadShape] : []),
          ...(savedCheckpoints[seed] ? ['saved checkpoint ' + seed] : []),
        ];
      },
    );
    for (const seed of seeds) {
      const omittedContainerPaths = new Map<number, string[]>();
      const { fresh, order, hasLoop, source, c9 } = runClaimForm(
        seed,
        (operation, saved, reload) => {
          const omitted = [...saved.readings].flatMap(
            ([path, { isLive, value, output }]) =>
              isLive &&
              output === undefined &&
              (Array.isArray(value) || isRecord(value))
                ? [path]
                : [],
          );
          if (omitted.length) omittedContainerPaths.set(operation, omitted);
          if (!savedCheckpoints[seed]?.includes(operation)) return;
          const message =
            'saved checkpoint, form ' + seed + ', operation ' + operation;
          const checkpoint = saved.readings.get('/checkpoint')?.output;
          expect(checkpoint, message).toBeDefined();
          expect(reload.readings.get('/checkpoint')?.output, message).toEqual(
            checkpoint,
          );
        },
      );
      expect(source, 'C5 raw source, form ' + seed).toEqual([]);
      expect(
        c9.filter(
          ({ causes, operation, path }) =>
            !omittedContainerPaths
              .get(operation)
              ?.some((container) => atOrBelow(container, path)) &&
            !causes.includes('hidden source') &&
            !causes.includes('stored union source not carried by the load'),
        ),
        'C9 full live form ' + seed,
      ).toEqual([]);
      expect(
        fresh.filter(({ causes }) => causes.length === 0),
        (hasLoop ? 'C5 cyclic load, form ' : 'C5/C9 acyclic load, form ') +
          seed,
      ).toEqual([]);
      expect(
        order.filter(({ causes }) => causes.length === 0),
        'text order, form ' + seed,
      ).toEqual([]);
    }
  },
);
