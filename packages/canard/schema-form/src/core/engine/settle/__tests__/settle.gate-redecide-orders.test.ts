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

describe('generated gate forms settle independently of the declaration order of sibling properties', () => {
  const sampler = createSeedSampler(SEEDS, ORDERED_GATE_CLASSES, 10);

  it(`reads the same values, liveness and selected types in ${SHUFFLES} shuffled orders (${sampler.label})`, () => {
    const differing: { seed: number; shuffle: number }[] = [];
    let opaque = 0;
    for (let seed = 1; sampler.has(seed); seed++) {
      const { shape, schema, load, isOpaque } = createOrderedGateForm(seed);
      if (!sampler.accept(shape)) continue;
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
  });
});
