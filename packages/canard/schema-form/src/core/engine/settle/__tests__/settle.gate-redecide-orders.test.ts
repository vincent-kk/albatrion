import { isDeepStrictEqual } from 'node:util';

import { describe, expect, it } from 'vitest';

import { createSeedSampler } from '../../__tests__/fixtures/createSeedSampler';
import {
  ORDERED_GATE_CLASSES,
  createOrderedGateForm,
  createRandom,
} from './fixtures/createOrderedGateForm';
import { readSettledForm } from './fixtures/readSettledForm';
import { reorderProperties } from './fixtures/reorderProperties';

/** Seeds of the complete range. */
const SEEDS = 300;
/** Shuffled declaration orders compared with the generated one per seed. */
const SHUFFLES = 3;
/**
 * Seeds, per sampling profile, that read differently from a fresh load of their own settled value
 * because a condition reads a gated default filled in the same load (the fill class of the boundary
 * scene `fills/default-chosen-by-a-filled-default`, outside this piece). Every other seed must agree.
 */
const FILLED_SEEDS: Record<string, number> = {
  '300 seeds': 68,
  '30 stratified seeds (3 classes x 10)': 7,
};

describe('generated gate forms settle independently of the declaration order of sibling properties', () => {
  const freshSampler = createSeedSampler(SEEDS, ORDERED_GATE_CLASSES, 10);

  it.each(ORDERED_GATE_CLASSES)(
    `%s seeds read the same values, liveness and selected types in ${SHUFFLES} shuffled orders`,
    (drawn) => {
      const sampler = createSeedSampler(SEEDS, [drawn], 10);
      const differing: { seed: number; shuffle: number }[] = [];
      let opaque = 0;
      for (let seed = 1; sampler.has(seed); seed++) {
        const { shape, schema, load, isOpaque } = createOrderedGateForm(seed);
        if (shape !== drawn || !sampler.accept(shape)) continue;
        if (isOpaque) opaque++;
        const generated = readSettledForm(schema, load, ['/u', '/r/w']);
        expect(generated.status, `seed ${seed}`).toBe('stable');
        const random = createRandom(seed * 7919);
        for (let shuffle = 1; shuffle <= SHUFFLES; shuffle++) {
          const shuffled = reorderProperties(schema, (names) =>
            names
              .map((name) => ({ name, rank: random() }))
              .sort((left, right) => left.rank - right.rank)
              .map(({ name }) => name),
          );
          const readings = readSettledForm(shuffled, load, ['/u', '/r/w']);
          if (!isDeepStrictEqual(readings, generated))
            differing.push({ seed, shuffle });
        }
      }
      expect(sampler.shortfall()).toStrictEqual([]);
      expect(opaque).toBeGreaterThan(0);
      expect(differing).toStrictEqual([]);
    },
  );

  it(`reads as a fresh load of its own settled value outside the fill class (${freshSampler.label})`, () => {
    const filled: number[] = [];
    const unexplained: number[] = [];
    for (let seed = 1; freshSampler.has(seed); seed++) {
      const { shape, schema, load, readsFilledDefault } =
        createOrderedGateForm(seed);
      if (!freshSampler.accept(shape)) continue;
      const generated = readSettledForm(schema, load, ['/u', '/r/w']);
      const fresh = readSettledForm(schema, generated.value, ['/u', '/r/w']);
      if (!isDeepStrictEqual(fresh, generated))
        (readsFilledDefault ? filled : unexplained).push(seed);
    }
    expect(freshSampler.shortfall()).toStrictEqual([]);
    expect(unexplained).toStrictEqual([]);
    expect(filled.length).toBe(FILLED_SEEDS[freshSampler.label]);
  });
});
