import { expect, it } from 'vitest';

import { createRetainedSlotTree } from './fixtures/createRetainedSlotTree';

it('materializes nested slot values in document order with frozen stable references', () => {
  const tree = createRetainedSlotTree();
  const activeHost = tree.group.inactiveValues;
  expect(activeHost).toEqual([{ path: '/group/held', value: 'hidden' }]);
  expect(tree.group.inactiveValues).toBe(activeHost);
  tree.close();
  expect(tree.group.inactiveValues).toBe(activeHost);
  const inactive = tree.root.inactiveValues;
  expect(inactive).toEqual([
    {
      path: '/group',
      value: {
        childOpen: false,
        leaf: 'kept',
        held: 'hidden',
        list: [{ text: 'first' }],
        extra: { retained: true },
      },
    },
  ]);
  expect(Object.isFrozen(inactive)).toBe(true);
  expect(inactive.every(Object.isFrozen)).toBe(true);
  expect(tree.root.inactiveValues).toBe(inactive);
  tree.leaf.setValue('overlay');
  expect(tree.root.inactiveValues).toBe(inactive);
  tree.close();
  expect(tree.root.inactiveValues).toBe(inactive);
  expect(tree.group.inactiveValues).toBe(activeHost);
  expect(inactive[0]).toEqual({
    path: '/group',
    value: {
      childOpen: false,
      leaf: 'kept',
      held: 'hidden',
      list: [{ text: 'first' }],
      extra: { retained: true },
    },
  });
});

it('keeps unread detached slot reads independent of later writes and re-entry', () => {
  const tree = createRetainedSlotTree();
  tree.close();
  tree.held.setValue('overlay');
  tree.open();
  expect(tree.group.inactiveValues).toEqual([
    { path: '/group/held', value: 'hidden' },
  ]);
  const frozen = tree.group.inactiveValues;
  expect(tree.root.find('/group')!.inactiveValues).toEqual([
    { path: '/group/held', value: 'hidden' },
  ]);
  tree.root.resetSubtree();
  expect(tree.group.inactiveValues).toBe(frozen);
});

it('does not republish an untouched host when a sibling branch changes', () => {
  const tree = createRetainedSlotTree();
  const held = tree.group.inactiveValues;
  tree.root.find('/group/leaf')!.setValue('changed');
  expect(tree.group.inactiveValues).toBe(held);
  expect(tree.root.inactiveValues[0]).toBe(held[0]);
});
