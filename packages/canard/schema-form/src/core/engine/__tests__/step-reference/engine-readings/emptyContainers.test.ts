import { expect, it } from 'vitest';

import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';

it('leaves each empty array position vacant whatever its kind', () => {
  const { root } = makeFieldNodeTree({
    type: 'object',
    properties: {
      leaves: { type: 'array', items: { type: 'string' } },
      objects: {
        type: 'array',
        items: { type: 'object', properties: { name: { type: 'string' } } },
      },
      arrays: {
        type: 'array',
        items: { type: 'array', items: { type: 'string' } },
      },
    },
  });
  root.setValue({
    leaves: [undefined],
    objects: [undefined],
    arrays: [undefined],
  });
  expect(root.outputValue).toEqual({
    leaves: [undefined],
    objects: [undefined],
    arrays: [undefined],
  });
});

it('composes empty containers and omits them from their parent by default', () => {
  const { root } = makeFieldNodeTree({
    type: 'object',
    properties: {
      hidden: { type: 'object', properties: { name: { type: 'string' } } },
      shown: { type: 'object', options: { omitEmpty: false } },
      list: { type: 'array', items: { type: 'string' } },
      nil: { type: 'object', nullable: true },
    },
  });
  root.setValue({ list: [], nil: null });
  expect(root.find('/hidden')?.value).toEqual({});
  expect(root.find('/list')?.value).toEqual([]);
  expect(root.outputValue).toEqual({ shown: {}, nil: null });
});

it('preserves an empty container at the root', () => {
  const object = makeFieldNodeTree({ type: 'object' }).root;
  const array = makeFieldNodeTree({
    type: 'array',
    items: { type: 'string' },
  }).root;
  object.setValue({});
  array.setValue([]);
  expect([object.outputValue, array.outputValue]).toEqual([{}, []]);
});
