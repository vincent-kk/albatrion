import { expect, it } from 'vitest';

import { createDispatchTree } from '../../../../../__tests__/fixtures/createDispatchTree';
import { dispatchMount, dispatchRemove } from '../../../../dispatch';
import { readFieldNodeDefaultValue } from '../utils/readings/readFieldNodeDefaultValue';

it('keeps the load value of the preceding commit on a removed item a caller still holds', () => {
  const { root, runtime } = createDispatchTree(
    {
      type: 'object',
      properties: { rows: { type: 'array', items: { type: 'string' } } },
    },
    { rows: ['a', 'b'] },
  );
  dispatchMount(root);
  const rows = root.__childrenByName__?.rows;
  const removed = rows?.children?.[0];
  if (!rows || !removed) throw Error('Expected two loaded items');
  const initialSnapshot = runtime.loadSnapshot;
  expect(readFieldNodeDefaultValue(removed)).toBe('a');
  dispatchRemove(rows, 0);
  expect(removed.isDetached).toBe(true);
  expect(readFieldNodeDefaultValue(removed)).toBe('a');
  expect(readFieldNodeDefaultValue(rows.children?.[0] ?? rows)).toBe('b');
  expect(runtime.loadSnapshot).toBe(initialSnapshot);
});
