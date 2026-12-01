import { expect, it } from 'vitest';

import { createDispatchTree } from '../../__tests__/fixtures/createDispatchTree';
import { dispatchMount, dispatchSetValue } from '../../write';
import { readFieldNodeInactiveValues } from '../publish';
import { getDispatchNode } from './fixtures/getDispatchNode';

it('keeps sources at their original array positions when the list reopens', () => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      list: {
        type: 'array',
        controls: { active: '#/open', unsetOnInactive: true },
        items: {
          type: 'object',
          properties: {
            drop: { type: 'number' },
            keep: { type: 'number', controls: { unsetOnInactive: false } },
          },
        },
      },
    },
  });
  dispatchMount(root, {
    open: true,
    list: [{ drop: 1 }, { drop: 2, keep: 12 }, { drop: 3 }, { keep: 24 }],
  });
  dispatchSetValue(getDispatchNode(root, 'open'), false);
  expect(readFieldNodeInactiveValues(root)).toEqual([
    { path: '/list/1/keep', value: 12 },
    { path: '/list/3/keep', value: 24 },
  ]);
  dispatchSetValue(getDispatchNode(root, 'open'), true);
  expect(root.__outputValue__).toEqual({
    open: true,
    list: [{}, { keep: 12 }, {}, { keep: 24 }],
  });
  expect(getDispatchNode(root, 'list').children).toHaveLength(4);
});

it('restores scalar items that explicitly keep their own source, an empty item as its null', () => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      list: {
        type: 'array',
        controls: { active: '#/open', unsetOnInactive: true },
        items: { type: 'string', controls: { unsetOnInactive: false } },
      },
    },
  });
  dispatchMount(root, { open: true, list: ['first', undefined, 'last'] });
  dispatchSetValue(getDispatchNode(root, 'open'), false);
  expect(readFieldNodeInactiveValues(root)).toEqual([
    { path: '/list/0', value: 'first' },
    { path: '/list/1', value: null },
    { path: '/list/2', value: 'last' },
  ]);
  dispatchSetValue(getDispatchNode(root, 'open'), true);
  expect(root.__outputValue__).toEqual({
    open: true,
    list: ['first', null, 'last'],
  });
});

it('retains the positions containing sources in nested clearing arrays', () => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      list: {
        type: 'array',
        controls: { active: '#/open', unsetOnInactive: true },
        items: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              drop: { type: 'number' },
              keep: { type: 'number', controls: { unsetOnInactive: false } },
            },
          },
        },
      },
    },
  });
  dispatchMount(root, {
    open: true,
    list: [[{ drop: 1 }], [{ drop: 2 }, { keep: 12 }], [{ keep: 24 }]],
  });
  dispatchSetValue(getDispatchNode(root, 'open'), false);
  expect(readFieldNodeInactiveValues(root)).toEqual([
    { path: '/list/1/1/keep', value: 12 },
    { path: '/list/2/0/keep', value: 24 },
  ]);
  dispatchSetValue(getDispatchNode(root, 'open'), true);
  expect(root.__outputValue__).toEqual({
    open: true,
    list: [[], [{}, { keep: 12 }], [{ keep: 24 }]],
  });
});

it('keeps clearing arrays without keep descendants empty on re-entry', () => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      list: {
        type: 'array',
        controls: { active: '#/open', unsetOnInactive: true },
        items: { type: 'number' },
      },
    },
  });
  dispatchMount(root, { open: true, list: [1, 2] });
  dispatchSetValue(getDispatchNode(root, 'open'), false);
  expect(readFieldNodeInactiveValues(root)).toEqual([]);
  dispatchSetValue(getDispatchNode(root, 'open'), true);
  expect(getDispatchNode(root, 'list').__itemCount__).toBe(0);
  expect(root.__outputValue__).toEqual({ open: true });
});

it('keeps the new default through ordinary inactivity and clears it on another type switch', () => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      number: { type: 'boolean' },
      list: {
        type: 'array',
        controls: { active: '#/open', unsetOnInactive: true },
        items: {
          type: 'object',
          allOf: [
            {
              controls: { active: '#/number' },
              properties: {
                keep: { type: 'number', controls: { unsetOnInactive: false } },
              },
            },
            {
              controls: { active: '!#/number' },
              properties: {
                keep: {
                  type: 'string',
                  default: 'held',
                  controls: { unsetOnInactive: false },
                },
              },
            },
          ],
        },
      },
    },
  });
  dispatchMount(root, { open: true, number: true, list: [{ keep: 12 }] });
  dispatchSetValue(getDispatchNode(root, 'number'), false);
  dispatchSetValue(getDispatchNode(root, 'open'), false);
  dispatchSetValue(getDispatchNode(root, 'open'), true);
  expect(getDispatchNode(root, 'list', '0', 'keep').source).toBe('held');
  dispatchSetValue(getDispatchNode(root, 'number'), true);
  expect(getDispatchNode(root, 'list', '0', 'keep').source).toBeUndefined();
});

it('fills the replacement in an installed item position and clears it on switch-back', () => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      number: { type: 'boolean' },
      list: {
        type: 'array',
        controls: { active: '#/open', unsetOnInactive: true },
        allOf: [
          {
            controls: { active: '#/number' },
            items: { type: 'number', controls: { unsetOnInactive: false } },
          },
          {
            controls: { active: '!#/number' },
            items: {
              type: 'string',
              default: 'held',
              controls: { unsetOnInactive: false },
            },
          },
        ],
      },
    },
  });
  dispatchMount(root, { open: true, number: true, list: [12] });
  dispatchSetValue(getDispatchNode(root, 'number'), false);
  dispatchSetValue(getDispatchNode(root, 'open'), false);
  dispatchSetValue(getDispatchNode(root, 'open'), true);
  expect(getDispatchNode(root, 'list', '0').source).toBe('held');
  dispatchSetValue(getDispatchNode(root, 'number'), true);
  expect(getDispatchNode(root, 'list', '0').source).toBeNull();
});

it('leaves the first property source empty when a later row survives', () => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      number: { type: 'boolean' },
      list: {
        type: 'array',
        controls: { active: '#/open', unsetOnInactive: true },
        items: {
          type: 'object',
          allOf: [
            {
              controls: { active: '#/number' },
              properties: {
                keep: { type: 'number', controls: { unsetOnInactive: false } },
              },
            },
            {
              controls: { active: '!#/number' },
              properties: {
                keep: {
                  type: 'string',
                  default: 'held',
                  controls: { unsetOnInactive: false },
                },
              },
            },
          ],
        },
      },
    },
  });
  dispatchMount(root, {
    open: true,
    number: true,
    list: [{}, {}, { keep: 12 }],
  });
  dispatchSetValue(getDispatchNode(root, 'open'), false);
  expect(readFieldNodeInactiveValues(root)).toEqual([
    { path: '/list', value: [undefined, undefined, { keep: 12 }] },
  ]);
  dispatchSetValue(getDispatchNode(root, 'open'), true);
  expect(getDispatchNode(root, 'list').children).toHaveLength(3);
  expect(getDispatchNode(root, 'list', '0', 'keep').source).toBeUndefined();
  dispatchSetValue(getDispatchNode(root, 'number'), false);
  expect(getDispatchNode(root, 'list', '0', 'keep').source).toBeUndefined();
  dispatchSetValue(getDispatchNode(root, 'number'), true);
  expect(getDispatchNode(root, 'list', '0', 'keep').source).toBeUndefined();
});

it('leaves the first nullable item empty when a later item source survives', () => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      number: { type: 'boolean' },
      list: {
        type: 'array',
        controls: { active: '#/open', unsetOnInactive: true },
        allOf: [
          {
            controls: { active: '#/number' },
            items: {
              type: ['number', 'null'],
              controls: { unsetOnInactive: false },
            },
          },
          {
            controls: { active: '!#/number' },
            items: {
              type: ['string', 'null'],
              default: 'held',
              controls: { unsetOnInactive: false },
            },
          },
        ],
      },
    },
  });
  dispatchMount(root, {
    open: true,
    number: true,
    list: [undefined, undefined, 12],
  });
  dispatchSetValue(getDispatchNode(root, 'open'), false);
  expect(readFieldNodeInactiveValues(root)).toEqual([
    { path: '/list', value: [undefined, undefined, 12] },
  ]);
  dispatchSetValue(getDispatchNode(root, 'open'), true);
  expect(getDispatchNode(root, 'list').children).toHaveLength(3);
  expect(getDispatchNode(root, 'list', '0').source).toBeUndefined();
  dispatchSetValue(getDispatchNode(root, 'number'), false);
  expect(getDispatchNode(root, 'list', '0').source).toBeUndefined();
  dispatchSetValue(getDispatchNode(root, 'number'), true);
  expect(getDispatchNode(root, 'list', '0').source).toBeUndefined();
});

it('clears the list when its items have no supplied source to keep', () => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      list: {
        type: 'array',
        controls: { active: '#/open', unsetOnInactive: true },
        items: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            tags: {
              type: 'array',
              items: { type: 'string' },
              controls: { unsetOnInactive: false },
            },
          },
        },
      },
    },
  });
  dispatchMount(root, { open: true, list: [{ name: 'a' }, { name: 'b' }] });
  dispatchSetValue(getDispatchNode(root, 'open'), false);
  dispatchSetValue(getDispatchNode(root, 'open'), true);
  expect(getDispatchNode(root, 'list').children).toHaveLength(0);
  expect(root.__outputValue__).toEqual({ open: true });
});
