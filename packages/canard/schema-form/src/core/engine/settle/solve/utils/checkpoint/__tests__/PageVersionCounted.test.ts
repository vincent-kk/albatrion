import { expect, it } from 'vitest';

import { PageVersion } from '../PageVersion';
import { runPageModel } from './fixtures/runPageModel';

/** Seed and length of the randomized model runs. */
const seed = 0x5eed_2026;
const steps = 6_000;

it('counts both cells when a counted editor writes 0, 32 and then 1', () => {
  // The proof check's counterexample: the write of 1 lands in a leaf the editor already owns.
  const editor = new PageVersion<object>(undefined, true).edit();
  editor.write(0, {});
  editor.write(32, {});
  editor.write(1, {});
  expect(Reflect.get(Reflect.get(editor, '__root__') as object, 'count')).toBe(3);
  expect(editor.readFirstFree()).toBe(2);
});

it('keeps counts, the first free address and every sealed read exact on a counted store', () => {
  const { violations, seals } = runPageModel(true, seed, steps);
  expect(violations).toEqual([]);
  expect(seals).toBeGreaterThan(0);
});

it('keeps every read of an uncounted store and its sealed versions exact', () => {
  const { violations, seals } = runPageModel(false, seed, steps);
  expect(violations).toEqual([]);
  expect(seals).toBeGreaterThan(0);
});
