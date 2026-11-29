import { expect, it } from 'vitest';

import { mountPublicTree } from './fixtures/mountPublicTree';

it('restores an item’s retained descendants and extras when the item re-enters', () => {
  const item = { x: 5, extra: 'kept', z: 4 };
  const tree = mountPublicTree(
    {
      type: 'object',
      properties: {
        show: { type: 'boolean' },
        keep: { type: 'number' },
        open: { type: 'boolean' },
        list: {
          type: 'array',
          controls: { active: '../open', unsetOnInactive: true },
          items: {
            type: 'object',
            controls: { active: '../../show', unsetOnInactive: false },
            properties: { x: { type: 'number' }, extra: { type: 'string' } },
          },
        },
      },
    },
    { open: true, show: true, keep: 9, list: [item] },
  );
  tree.at('/show').setValue(false);
  tree.at('/show').setValue(true);
  expect(tree.root.outputValue).toEqual({
    open: true,
    show: true,
    keep: 9,
    list: [item],
  });

  tree.at('/show').setValue(false);
  tree.at('/open').setValue(false);
  tree.at('/open').setValue(true);
  tree.at('/show').setValue(true);
  expect(tree.root.outputValue).toEqual({
    open: true,
    show: true,
    keep: 9,
    list: [item],
  });
});
