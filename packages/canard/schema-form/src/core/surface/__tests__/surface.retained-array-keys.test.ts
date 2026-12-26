import { expect, it } from 'vitest';

import { createRetainedSlotTree } from './fixtures/createRetainedSlotTree';

// filid:contract surface-slot-array-keys
it('issues fresh array item keys when cloning a retained array subtree', () => {
  const tree = createRetainedSlotTree();
  if (tree.list.type !== 'array') throw new Error('Expected a list');
  tree.list.push({ text: 'first' });
  tree.list.remove(0);
  const previous = tree.root.find('/group/list/0')!;
  const oldKey = Reflect.get(previous, '__itemKey__');
  expect(oldKey).toBeGreaterThan(0);
  tree.close();
  tree.open();
  const item = tree.root.find('/group/list/0')!;
  expect(item).not.toBe(previous);
  expect(Reflect.get(item, '__itemKey__')).toBe(0);
  expect(item.value).toEqual({ text: 'first' });
  const firstNewKey = Reflect.get(item, '__itemKey__');
  tree.close();
  tree.open();
  const reopened = tree.root.find('/group/list/0')!;
  expect(reopened).not.toBe(item);
  expect(Reflect.get(reopened, '__itemKey__')).toBe(firstNewKey);
  expect(Reflect.get(previous, '__itemKey__')).toBe(oldKey);
});
