import { expect, it } from 'vitest';

import { SetValueOption } from '../type';
import { createRetainedSlotTree } from './fixtures/createRetainedSlotTree';

it('applies a host JSON overlay at clone while ignoring the old leaf write', () => {
  const tree = createRetainedSlotTree();
  tree.close();
  tree.leaf.setValue('ignored');
  tree.root.setValue({ group: { leaf: 'overlay' } }, SetValueOption.Merge);
  expect(tree.leaf.source).toBe('kept');
  tree.open();
  expect(tree.root.find('/group/leaf')!.source).toBe('kept');
  expect(tree.root.find('/group')!.extras).toEqual({
    extra: { retained: true },
  });
});

it('keeps omitted inactive descendants during a root replacement', () => {
  const tree = createRetainedSlotTree();
  tree.close();
  tree.group.setValue({ leaf: 'ignored' });
  tree.root.setValue({ open: false, group: { leaf: 'replacement' } });
  tree.open();
  expect(tree.root.find('/group/leaf')!.source).toBe('kept');
  expect(tree.root.find('/group')!.extras).toEqual({
    extra: { retained: true },
  });
  expect(tree.root.find('/group')!.inactiveValues).toEqual([
    { path: '/group/held', value: 'hidden' },
  ]);
  expect(tree.leaf.source).toBe('kept');
});

it('merges a host overlay while retaining unwritten descendants and extras', () => {
  const tree = createRetainedSlotTree();
  tree.close();
  tree.group.setValue({ leaf: 'ignored' }, SetValueOption.Merge);
  tree.root.setValue({ group: { leaf: 'merged' } }, SetValueOption.Merge);
  tree.open();
  expect(tree.root.find('/group/leaf')!.source).toBe('kept');
  expect(tree.root.find('/group/list/0')!.value).toEqual({ text: 'first' });
  expect(tree.root.find('/group')!.extras).toEqual({
    extra: { retained: true },
  });
  expect(tree.root.find('/group')!.inactiveValues).toEqual([
    { path: '/group/held', value: 'hidden' },
  ]);
});

it('retains the omitted inactive group through a root replacement', () => {
  const tree = createRetainedSlotTree();
  tree.close();
  tree.root.setValue({ open: false });
  expect(tree.root.inactiveValues).toEqual([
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
  tree.open();
  expect(tree.root.find('/group/leaf')!.source).toBe('kept');
  expect(tree.root.find('/group')!.extras).toEqual({
    extra: { retained: true },
  });
  expect(tree.leaf.source).toBe('kept');
});

it('shows a write to an inactive leaf as a key and restores the retained value', () => {
  const tree = createRetainedSlotTree();
  tree.close();
  tree.root.setValue({ open: false, group: { leaf: 'root overlay' } });
  expect(tree.group.value).toMatchObject({ leaf: 'kept' });
  expect(tree.root.inactiveValues).toEqual([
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
  expect(tree.root.outputValue).toEqual({
    open: false,
    group: { leaf: 'root overlay' },
  });
  tree.open();
  expect(tree.root.find('/group/leaf')!.source).toBe('kept');
  expect(tree.root.find('/group')!.inactiveValues).toEqual([
    { path: '/group/held', value: 'hidden' },
  ]);
  expect(tree.root.find('/group')!.extras).toEqual({
    extra: { retained: true },
  });
});

it('ignores an old reference write while the same kind has a live lifetime', () => {
  const tree = createRetainedSlotTree();
  tree.close();
  tree.open();
  tree.leaf.setValue('ignored');
  expect(tree.root.find('/group/leaf')!.source).toBe('kept');
  tree.close();
  tree.leaf.setValue('latest absent source');
  tree.open();
  expect(tree.root.find('/group/leaf')!.source).toBe('kept');
});
