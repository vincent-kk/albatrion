import { expect, it } from 'vitest';

import { replayCorpus } from './fixtures/defaultReplay/replayCorpus';
import { getDefaultReplays } from './fixtures/defaultReplay/getDefaultReplays';

/** @param owner - Observed public value. @param key - Property to read. @returns The property's observed reference. */
function readProperty(owner: unknown, key: string): unknown {
  return owner && typeof owner === 'object' ? Reflect.get(owner, key) : undefined;
}

it.each(replayCorpus.compoundFormulas)('preserves compound formula values and aliases with opaque values $opaque', async ({ opaque, compound }) => {
  const observed = await getDefaultReplays(compound, 'compound formula input');
  expect(observed.formulaCalls?.slice(1)).toEqual([[], [], [], ['/result']]);
  expect(observed.outputs[1]).toHaveProperty('result.value', 1);
  expect(observed.outputs[2]).toHaveProperty('result.value', 1);
  expect(observed.outputs[4]).toHaveProperty('result.value', 9);
  if (opaque) {
    const tree = observed.outputs[4];
    const payload = readProperty(tree, 'payload');
    const result = readProperty(tree, 'result');
    expect(readProperty(payload, 'date')).toBeInstanceOf(Date);
    expect(readProperty(payload, 'file')).toBeInstanceOf(File);
    expect(readProperty(result, 'date')).toBe(readProperty(payload, 'date'));
    expect(readProperty(result, 'file')).toBe(readProperty(payload, 'file'));
  }
}, 60_000);

it.each(replayCorpus.compoundFormulas)('replays held compound values on shared and replaced pages with Date $opaque', async ({ opaque, held }) => {
  const observed = await getDefaultReplays(held, 'held compound formula');
  expect(observed.heldFormulas?.[1]).toContain('/result');
  expect(observed.heldFormulas?.[2]).toContain('/result');
  expect(observed.heldFormulaArgumentChanges?.[2]).toContain('/result');
  expect(observed.outputs[3]).toHaveProperty('result.number', 1);
  if (opaque) {
    const tree = observed.outputs[3];
    expect(readProperty(readProperty(tree, 'result'), 'date')).toBe(readProperty(readProperty(tree, 'payload'), 'date'));
  }
}, 60_000);

it('replays a scalar formula result as the base does when its compound input first becomes held', async () => {
  const observed = await getDefaultReplays(replayCorpus.compoundScalar, 'compound input and scalar result');
  expect(observed.formulaCalls?.slice(1)).toEqual([[], [], [], ['/result']]);
  expect(observed.outputs[1]).toHaveProperty('result', 1);
  expect(observed.outputs[4]).toHaveProperty('result', 9);
}, 60_000);
