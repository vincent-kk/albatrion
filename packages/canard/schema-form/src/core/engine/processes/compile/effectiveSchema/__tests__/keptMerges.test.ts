import { expect, it } from 'vitest';

import { ANSWERS_LIMIT } from '../../../../foundations/constants/answersLimit';
import { createEffectiveFieldNode } from '../../__tests__/fixtures/createEffectiveFieldNode';
import { mergeEffectiveSchema } from '../utils/merge/mergeEffectiveSchema';

/** Rows of one list share a template, so one input can ask for more merges of it than the limit. */
const COUNT = 9 * ANSWERS_LIMIT;

it('keeps every merge of an input, and forgets between inputs those that none of the last ones used', () => {
  const node = createEffectiveFieldNode([
    ...Array.from({ length: COUNT }, (_, at) => ({ title: `T${at}` })),
    { description: 'beside a title' },
  ]);
  const inputs = { count: 0 };
  const merge = (at: number) =>
    mergeEffectiveSchema(node, [], { inputs }, undefined, [
      node.declarations[at],
    ]);
  const all = Array.from({ length: COUNT }, (_, at) => merge(at));
  expect(all.every((merged, at) => merge(at) === merged)).toBe(true);
  // Two inputs later all of them are there still, and the first one is used on.
  inputs.count += 2;
  expect(merge(COUNT - 1)).toBe(all[COUNT - 1]);
  for (; inputs.count < 6; inputs.count++) expect(merge(0)).toBe(all[0]);
  // A merge that was never asked for finds the memo full.
  mergeEffectiveSchema(node, [], { inputs }, undefined, [
    node.declarations[0],
    node.declarations[COUNT],
  ]);
  expect(merge(0)).toBe(all[0]);
  expect(merge(2)).toEqual(all[2]);
  expect(merge(2)).not.toBe(all[2]);
});
