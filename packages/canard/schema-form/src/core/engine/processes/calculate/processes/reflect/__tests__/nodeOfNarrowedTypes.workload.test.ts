import { expect, it } from 'vitest';

import { createRandom } from '../../../../../__tests__/fixtures/createRandom';
import { POSITIONS, drawNarrowedForm } from './fixtures/narrowedForms';
import { playNarrowedForm } from './fixtures/playNarrowedForm';

/**
 * Judge which node shows a field whose types conditions narrow or make conflict. The model answers the values of these forms and tells no
 * node, so the contracts of `prepare` and `reflect` are the only answer. `judgeNarrowedTypes` states them without the engine.
 */

/** The seeds of one case. Every seed gives a few forms, each played at all positions of a field. */
const SEEDS_OF_PART = 30;
const FORMS_OF_SEED = 5;
const STEPS = 5;

it.each([0, 1, 2, 3])('shows a field as the contracts say while its pieces turn on and off: part %i', (part) => {
  const broken: unknown[] = [];
  for (let seed = part * SEEDS_OF_PART; seed < (part + 1) * SEEDS_OF_PART; seed++) {
    const { next } = createRandom(seed + 1);
    for (let count = 0; count < FORMS_OF_SEED; count++) {
      const form = drawNarrowedForm(next);
      const walk = Array.from({ length: STEPS }, () => form.pieces.map(() => next() < 0.6));
      const plays = POSITIONS.map((position) => ({ position, ...playNarrowedForm(form, position, walk) }));
      for (const { position, broken: promises, shown } of plays) {
        if (promises.length > 0) broken.push({ seed, position, form, promises });
        if (shown.join() !== plays[0].shown.join()) broken.push({ seed, position, form, walk, shown, asProperty: plays[0].shown });
      }
    }
  }
  expect(broken).toEqual([]);
});
