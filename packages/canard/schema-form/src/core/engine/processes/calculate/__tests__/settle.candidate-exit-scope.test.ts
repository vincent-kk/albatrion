import { expect, it } from 'vitest';

import { mountPublicTree } from './fixtures/mountPublicTree';

it('recovers the source of an object after its terminal replacement exits', () => {
  const tree = mountPublicTree(
    {
      type: 'object',
      properties: { a: { type: 'boolean' }, b: { type: 'boolean' } },
      allOf: [
        {
          controls: { active: './a' },
          properties: {
            v: { type: 'object', properties: { x: { type: 'number' } } },
          },
        },
        {
          controls: { active: './b' },
          properties: {
            v: { type: 'string' },
          },
        },
      ],
    },
    { a: true, b: false, v: { x: 5 } },
  );
  tree.at('/a').setValue(false);
  tree.at('/b').setValue(true);
  tree.at('/b').setValue(false);
  tree.at('/a').setValue(true);
  expect(tree.root.outputValue).toEqual({ a: true, b: false, v: { x: 5 } });
  expect(tree.at('/v/x').source).toBe(5);
});

it('preserves an array position with a retained descendant and its sibling object', () => {
  const tree = mountPublicTree(
    {
      type: 'object',
      properties: {
        open: { type: 'boolean' },
        other: { type: 'object', properties: { x: { type: 'number' } } },
        list: {
          type: 'array',
          controls: { active: '../open' },
          items: {
            type: 'object',
            properties: {
              show: { type: 'boolean' },
              drop: { type: 'number', controls: { active: '../show' } },
              keep: { type: 'number', controls: { active: '../show' } },
            },
          },
        },
      },
    },
    { open: true, other: { x: 5 }, list: [] },
  );
  tree.arrayAt('/list').push({ show: true, drop: 11, keep: 12 });
  tree.at('/list/0/show').setValue(false);
  tree.at('/open').setValue(false);
  tree.at('/open').setValue(true);
  expect(tree.root.outputValue).toEqual({
    open: true,
    other: { x: 5 },
    list: [{ show: false }],
  });
});
