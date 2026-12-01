import { expect, it } from 'vitest';

import type { JSONSchema } from '@/schema-form/types';

import { createDispatchTree } from '../../__tests__/fixtures/createDispatchTree';
import { dispatchMount, dispatchSetValue } from '../../write';
import { readFieldNodeInactiveValues } from '../publish';
import { getDispatchNode } from './fixtures/getDispatchNode';

it.each([
  { inactive: false, candidateOwner: false },
  { inactive: true, candidateOwner: false },
  { inactive: false, candidateOwner: true },
  { inactive: true, candidateOwner: true },
])(
  'restores kept array items with inactive=$inactive and candidateOwner=$candidateOwner',
  ({ inactive, candidateOwner }) => {
    const run = () => {
      const { root } = createDispatchTree({
        type: 'object',
        ...(candidateOwner
          ? {
              allOf: [
                {
                  controls: { active: false },
                  properties: {
                    list: {
                      type: 'object',
                      properties: { other: { type: 'string' } },
                    },
                  },
                },
              ],
            }
          : undefined),
        properties: {
          open: { type: 'boolean' },
          show: { type: 'boolean' },
          list: {
            type: 'array',
            controls: { active: '#/open', unsetOnInactive: true },
            items: {
              type: 'object',
              properties: {
                drop: { type: 'number', controls: { active: '#/show' } },
                keep: {
                  type: 'number',
                  controls: { active: '#/show', unsetOnInactive: false },
                },
              },
            },
          },
        },
      });
      dispatchMount(root, {
        open: true,
        show: true,
        list: [{ drop: 11, keep: 12 }],
      });
      if (inactive) dispatchSetValue(getDispatchNode(root, 'show'), false);
      dispatchSetValue(getDispatchNode(root, 'open'), false);
      const closed = readFieldNodeInactiveValues(root);
      dispatchSetValue(getDispatchNode(root, 'open'), true);
      return {
        closed,
        reopened: root.__outputValue__,
        inactive: readFieldNodeInactiveValues(root),
      };
    };
    const actual = run();
    const hidden = [
      { path: '/list/0/drop', value: 11 },
      { path: '/list/0/keep', value: 12 },
    ];
    expect(actual.closed).toEqual(
      inactive ? hidden : [{ path: '/list/0/keep', value: 12 }],
    );
    expect(actual.reopened).toEqual({
      open: true,
      show: !inactive,
      list: [inactive ? {} : { keep: 12 }],
    });
    expect(actual.inactive).toEqual(inactive ? hidden : []);
  },
);

it.each<{ item: JSONSchema; list: unknown[]; paths: string[] }>([
  {
    item: {
      type: 'array',
      allOf: [
        { controls: { active: '#/a' }, items: { type: 'string' } },
        { controls: { active: '#/b' }, items: { type: 'number' } },
      ],
    },
    list: [['A']],
    paths: ['/list', '/list/0', '/list/0/0'],
  },
  {
    item: {
      type: 'object',
      allOf: [
        {
          controls: { active: '#/a' },
          properties: { x: { type: 'string' } },
        },
        {
          controls: { active: '#/b' },
          properties: { x: { type: 'number' } },
        },
      ],
    },
    list: [{ x: 'A' }],
    paths: ['/list', '/list/0/x'],
  },
])('lists retained array descendants at $paths', ({ item, list, paths }) => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      a: { type: 'boolean' },
      b: { type: 'boolean' },
      list: { type: 'array', controls: { active: '../open' }, items: item },
    },
  });
  dispatchMount(root, { open: true, a: true, b: false, list });
  dispatchSetValue(getDispatchNode(root, 'open'), false);

  expect(readFieldNodeInactiveValues(root).map(({ path }) => path)).toEqual(
    paths,
  );
});
