import { expect, it } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import { dispatchMount, dispatchSetValue } from '../../dispatch';
import { readFieldNodeInactiveValues } from '../processes/reflect';
import { getDispatchNode } from './fixtures/getDispatchNode';

it('keeps sources at their original array positions when the list reopens', () => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      list: {
        type: 'array',
        controls: { active: '#/open' },
        items: {
          type: 'object',
          properties: {
            drop: { type: 'number' },
            keep: { type: 'number' },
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
    {
      path: '/list',
      value: [{ drop: 1 }, { drop: 2, keep: 12 }, { drop: 3 }, { keep: 24 }],
    },
  ]);
  dispatchSetValue(getDispatchNode(root, 'open'), true);
  expect(root.__outputValue__).toEqual({
    open: true,
    list: [{ drop: 1 }, { drop: 2, keep: 12 }, { drop: 3 }, { keep: 24 }],
  });
  expect(getDispatchNode(root, 'list').children).toHaveLength(4);
});

it('restores scalar items with their own source, an empty item as a vacancy', () => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      list: {
        type: 'array',
        controls: { active: '#/open' },
        items: { type: 'string' },
      },
    },
  });
  dispatchMount(root, { open: true, list: ['first', undefined, 'last'] });
  dispatchSetValue(getDispatchNode(root, 'open'), false);
  expect(readFieldNodeInactiveValues(root)).toEqual([
    { path: '/list', value: ['first', undefined, 'last'] },
  ]);
  dispatchSetValue(getDispatchNode(root, 'open'), true);
  expect(root.__outputValue__).toEqual({
    open: true,
    list: ['first', undefined, 'last'],
  });
});

it('retains the positions containing sources in nested arrays', () => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      list: {
        type: 'array',
        controls: { active: '#/open' },
        items: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              drop: { type: 'number' },
              keep: { type: 'number' },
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
    {
      path: '/list',
      value: [[{ drop: 1 }], [{ drop: 2 }, { keep: 12 }], [{ keep: 24 }]],
    },
  ]);
  dispatchSetValue(getDispatchNode(root, 'open'), true);
  expect(root.__outputValue__).toEqual({
    open: true,
    list: [[{ drop: 1 }], [{ drop: 2 }, { keep: 12 }], [{ keep: 24 }]],
  });
});

it('keeps an item source through inactivity and through another type switch', () => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      number: { type: 'boolean' },
      list: {
        type: 'array',
        controls: { active: '#/open' },
        items: {
          type: 'object',
          allOf: [
            {
              controls: { active: '#/number' },
              properties: {
                keep: { type: 'number' },
              },
            },
            {
              controls: { active: '!#/number' },
              properties: {
                keep: {
                  type: 'string',
                  default: 'held',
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
  expect(getDispatchNode(root, 'list', '0', 'keep').source).toBe(12);
  dispatchSetValue(getDispatchNode(root, 'number'), true);
  expect(getDispatchNode(root, 'list', '0', 'keep').source).toBe(12);
});

it('keeps the source of an installed item position across a type switch and back', () => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      number: { type: 'boolean' },
      list: {
        type: 'array',
        controls: { active: '#/open' },
        allOf: [
          {
            controls: { active: '#/number' },
            items: { type: 'number' },
          },
          {
            controls: { active: '!#/number' },
            items: {
              type: 'string',
              default: 'held',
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
  expect(getDispatchNode(root, 'list', '0').source).toBe(12);
  dispatchSetValue(getDispatchNode(root, 'number'), true);
  expect(getDispatchNode(root, 'list', '0').source).toBe(12);
});

it('leaves the first property source empty when a later row survives', () => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      number: { type: 'boolean' },
      list: {
        type: 'array',
        controls: { active: '#/open' },
        items: {
          type: 'object',
          allOf: [
            {
              controls: { active: '#/number' },
              properties: {
                keep: { type: 'number' },
              },
            },
            {
              controls: { active: '!#/number' },
              properties: {
                keep: {
                  type: 'string',
                  default: 'held',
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
    { path: '/list', value: [{}, {}, { keep: 12 }] },
  ]);
  dispatchSetValue(getDispatchNode(root, 'open'), true);
  expect(getDispatchNode(root, 'list').children).toHaveLength(3);
  expect(getDispatchNode(root, 'list', '0', 'keep').source).toBeUndefined();
  dispatchSetValue(getDispatchNode(root, 'number'), false);
  expect(getDispatchNode(root, 'list', '0', 'keep').source).toBeUndefined();
  expect(getDispatchNode(root, 'list', '2', 'keep').__value__).toBe('12');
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
        controls: { active: '#/open' },
        allOf: [
          {
            controls: { active: '#/number' },
            items: {
              type: ['number', 'null'],
            },
          },
          {
            controls: { active: '!#/number' },
            items: {
              type: ['string', 'null'],
              default: 'held',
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
  expect(getDispatchNode(root, 'list', '2').__value__).toBe('12');
  dispatchSetValue(getDispatchNode(root, 'number'), true);
  expect(getDispatchNode(root, 'list', '0').source).toBeUndefined();
});
