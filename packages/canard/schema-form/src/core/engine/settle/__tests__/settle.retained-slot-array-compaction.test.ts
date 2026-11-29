import { expect, it, vi } from 'vitest';

import { createDispatchTree } from '../../__tests__/fixtures/createDispatchTree';
import { dispatchMount, dispatchSetValue } from '../../write';
import { readFieldNodeInactiveValues } from '../utils/detached/readFieldNodeInactiveValues';
import * as policy from '../utils/slots/readSlotExitPolicy';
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
    {
      path: '/list',
      value: [undefined, { keep: 12 }, undefined, { keep: 24 }],
    },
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
    { path: '/list', value: ['first', null, 'last'] },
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
    {
      path: '/list',
      value: [undefined, [undefined, { keep: 12 }], [{ keep: 24 }]],
    },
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

it('retains one source when a kept item property changes kind', () => {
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
  expect(getDispatchNode(root, 'list', '0', 'keep').source).toBe(12);
  dispatchSetValue(getDispatchNode(root, 'number'), true);
  expect(getDispatchNode(root, 'list', '0', 'keep').source).toBe(12);
});

it('retains the number item fold while its installed string position is empty', () => {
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
  expect(getDispatchNode(root, 'list', '0').source).toBeNull();
  dispatchSetValue(getDispatchNode(root, 'number'), true);
  expect(getDispatchNode(root, 'list', '0').source).toBe(12);
});

it.each([
  { kind: 'object' as const, clear: true, visits: 3 },
  { kind: 'array' as const, clear: false, visits: 7 },
])(
  'preserves overlay visits for $kind exits with clear=$clear',
  ({ kind, clear, visits }) => {
    const properties = {
      drop: { type: 'number' as const },
      keep: { type: 'number' as const, controls: { unsetOnInactive: false } },
    };
    const { root } = createDispatchTree({
      type: 'object',
      properties: {
        open: { type: 'boolean' },
        list: {
          type: kind,
          controls: { active: '#/open', unsetOnInactive: clear },
          ...(kind === 'array'
            ? { items: { type: 'object', properties } }
            : { properties }),
        },
      },
    });
    dispatchMount(root, {
      open: true,
      list:
        kind === 'array'
          ? [
              { drop: 1, keep: 12 },
              { drop: 2, keep: 24 },
            ]
          : { drop: 1, keep: 12 },
    });
    const spy = vi.spyOn(policy, 'readSlotExitPolicy');
    try {
      dispatchSetValue(getDispatchNode(root, 'open'), false);
      expect(spy).toHaveBeenCalledTimes(visits);
    } finally {
      spy.mockRestore();
    }
    dispatchSetValue(getDispatchNode(root, 'open'), true);
    expect(root.__outputValue__).toEqual({
      open: true,
      list:
        kind === 'array'
          ? [
              { drop: 1, keep: 12 },
              { drop: 2, keep: 24 },
            ]
          : { keep: 12 },
    });
  },
);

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

it('visits a clearing array without keep declarations once, whatever its item count', () => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      list: {
        type: 'array',
        controls: { active: '#/open', unsetOnInactive: true },
        items: {
          type: 'object',
          properties: { a: { type: 'number' }, b: { type: 'number' } },
        },
      },
    },
  });
  dispatchMount(root, {
    open: true,
    list: Array.from({ length: 7 }, (_, index) => ({ a: index, b: index })),
  });
  const spy = vi.spyOn(policy, 'readSlotExitPolicy');
  try {
    dispatchSetValue(getDispatchNode(root, 'open'), false);
    expect(spy).toHaveBeenCalledTimes(1);
  } finally {
    spy.mockRestore();
  }
  dispatchSetValue(getDispatchNode(root, 'open'), true);
  expect(getDispatchNode(root, 'list').__itemCount__).toBe(0);
});
