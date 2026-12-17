import { expect, it } from 'vitest';

import { createDispatchTree } from '../../../../../__tests__/fixtures/createDispatchTree';
import { dispatchBatch, dispatchMount, dispatchSetValue } from '../../../../dispatch';

it('keeps the misfit records an earlier batch member lit when a later member lights none', () => {
  const { root, runtime } = createDispatchTree({
    type: 'object',
    properties: { amount: { type: 'number' }, note: { type: 'string' } },
  });
  dispatchMount(root, { amount: 1, note: 'a' });
  const { amount, note } = root.__childrenByName__ ?? {};
  if (!amount || !note) throw Error('Expected both live fields');
  dispatchBatch(root, () => {
    dispatchSetValue(amount, 'bad');
    dispatchSetValue(note, 'b');
  });
  expect([...runtime.misfitPaths]).toEqual(['/amount']);
  expect(runtime.misfitRecords).toEqual([
    expect.objectContaining({ path: '/amount', received: 'string' }),
  ]);
  dispatchSetValue(note, 'c');
  expect(runtime.misfitRecords).toEqual([]);
});
