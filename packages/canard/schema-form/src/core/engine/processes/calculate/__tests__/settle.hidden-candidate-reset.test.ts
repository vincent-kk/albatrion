import { expect, it } from 'vitest';

import { SetValueOption } from '@/schema-form/core/surface';

import { mountPublicTree } from './fixtures/mountPublicTree';

const schema = {
  type: 'object',
  properties: {
    a: { type: 'boolean' },
    b: { type: 'boolean' },
    box: {
      type: 'object',
      allOf: [
        {
          controls: { active: '../a' },
          properties: {
            v: { type: 'object', properties: { x: { type: 'number' } } },
          },
        },
        {
          controls: { active: '../b' },
          properties: { v: { type: 'string' } },
        },
      ],
    },
    outside: {
      type: 'object',
      properties: {
        show: { type: 'boolean' },
        hidden: { type: 'number', controls: { active: '../show' } },
      },
    },
  },
};

const initial = {
  a: true,
  b: false,
  box: { v: { x: 1 } },
  outside: { show: true, hidden: 7 },
};

it.each([
  ['whole write', 5],
  ['merge', 5],
  // The loaded candidate is an undeclared key of the box while its fragment does not apply.
  ['subtree reset', undefined],
  ['root reset', 1],
] as const)(
  'reopens a hidden candidate and an outside field after %s',
  (operation, x) => {
    const tree = mountPublicTree(schema, initial);
    tree.at('/box/v/x').setValue(5);
    tree.at('/a').setValue(false);
    tree.at('/outside/show').setValue(false);

    switch (operation) {
      case 'whole write':
        tree.at('/box').setValue({});
        break;
      case 'merge':
        tree.at('/box').setValue({ v: undefined }, SetValueOption.Merge);
        break;
      case 'subtree reset':
        tree.at('/box').resetSubtree();
        break;
      case 'root reset':
        tree.root.resetSubtree();
        break;
    }

    tree.at('/a').setValue(true);
    tree.at('/outside/show').setValue(true);
    expect(tree.root.outputValue).toEqual({
      ...initial,
      box: x === undefined ? undefined : { v: { x } },
    });
  },
);

it('loads a fresh input without inheriting hidden candidates', () => {
  const tree = mountPublicTree(schema, {
    a: false,
    b: false,
    box: {},
    outside: { show: false },
  });
  tree.at('/a').setValue(true);
  tree.at('/outside/show').setValue(true);
  expect(tree.root.outputValue).toEqual({
    a: true,
    b: false,
    outside: { show: true },
  });
});
