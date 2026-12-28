import { expect, it } from 'vitest';

import { createNode } from '../utils/install/proposal/createNode';
import { editWithin } from '../utils/install/proposal/editWithin';

/** Many writes into one container cost one copy of it, and what stands is never changed. */
it('copies each container once and edits the copy in place', () => {
  const standing = { list: [{ a: 1 }, { a: 2 }], beside: { b: 3 } };
  const node = createNode('container', 0, 'key', standing);
  const copies = new WeakSet<object>();
  editWithin(copies, node, ['list', '0', 'a'], 4);
  const first = node.value as typeof standing;
  const [list, row] = [first.list, first.list[0]];
  editWithin(copies, node, ['list', '0', 'c'], 5);
  editWithin(copies, node, ['list', '1'], undefined);
  editWithin(copies, node, ['beside', 'b'], undefined);
  expect(node.value).toBe(first);
  expect(first.list).toBe(list);
  expect(first.list[0]).toBe(row);
  expect(node.value).toEqual({ list: [{ a: 4, c: 5 }, undefined], beside: {} });
  expect(standing).toEqual({ list: [{ a: 1 }, { a: 2 }], beside: { b: 3 } });
});
