import { expect, it } from 'vitest';

import type { FieldNode } from '@/schema-form/core/surface';

import { step } from '../../../../__tests__/step-reference/step';
import { compareSelectedFieldHistory } from '../fixtures/compareSelectedFieldHistory';
import { runOnWaveReference } from '../fixtures/runOnWaveReference';
import { compareBranchUnionSequence } from './fixtures/compareBranchUnionSequence';

/** List whose items own a property that can become inactive. */
const itemList = {
  type: 'array',
  items: {
    type: 'object',
    properties: {
      k: { type: 'string' },
      h: { type: 'string', controls: { active: '#/on' } },
    },
  },
} as const;

/** Operations that hide one item property without removing its item. */
const hideItemProperty = [
  {
    kind: 'load',
    value: {
      on: true,
      obj: { z: 'z', list: [{ k: 'a', h: 'H' }, { k: 'b' }] },
    },
  },
  { path: '/on', value: false },
] as const;

it('removes an omitted live array with all its item sources', () => {
  compareBranchUnionSequence(
    {
      type: 'object',
      properties: {
        on: { type: 'boolean' },
        obj: {
          type: 'object',
          properties: { z: { type: 'string' }, list: itemList },
        },
      },
    },
    [...hideItemProperty, { path: '/obj', value: { z: 'q' } }],
    { value: { on: false, obj: { z: 'q' } } },
  );
});

it('does not reuse an inactive item source after replacing its array with a string', () => {
  compareBranchUnionSequence(
    {
      type: 'object',
      properties: {
        on: { type: 'boolean' },
        obj: {
          type: 'object',
          properties: {
            z: { type: 'string' },
            list: { ...itemList, type: ['array', 'string'] },
          },
        },
      },
    },
    [
      ...hideItemProperty,
      { path: '/obj/list', value: 's' },
      { path: '/obj/list', value: [{ k: 'c' }] },
      { path: '/on', value: true },
    ],
    { value: { on: true, obj: { z: 'z', list: [{ k: 'c' }] } } },
  );
});

it('keeps an omitted inactive named property across a whole object write', () => {
  compareBranchUnionSequence(
    {
      type: 'object',
      properties: {
        on: { type: 'boolean' },
        obj: {
          type: 'object',
          properties: {
            z: { type: 'string' },
            h: { type: 'string', controls: { active: '#/on' } },
          },
        },
      },
    },
    [
      { kind: 'load', value: { on: true, obj: { z: 'z', h: 'H' } } },
      { path: '/on', value: false },
      { path: '/obj', value: { z: 'q' } },
      { path: '/on', value: true },
    ],
    { value: { on: true, obj: { z: 'q', h: 'H' } } },
  );
});

it('removes the previous array membership when an object is written after narrowing', () => {
  compareBranchUnionSequence(
    {
      type: 'object',
      properties: {
        asObject: { type: 'boolean' },
        value: {
          type: ['array', 'object'],
          items: { type: 'string' },
          properties: { a: { type: 'string' } },
          allOf: [
            { type: 'object', controls: { active: '#/asObject' } },
            { type: 'array', controls: { active: '!#/asObject' } },
          ],
        },
      },
    },
    [
      { kind: 'load', value: { asObject: false, value: ['old'] } },
      { path: '/asObject', value: true },
      { path: '/value', value: { a: 'q' } },
      { path: '/asObject', value: false },
    ],
    { value: { asObject: false, value: { a: 'q' } } },
  );
});

it('clears old item sources when a whole write supplies an empty tuple', () => {
  const item = {
    type: 'object',
    controls: { active: '../../show' },
    properties: { v: { type: 'string' } },
  } as const;
  const value = { show: true, list: [] };
  const schema = {
    type: 'object',
    properties: {
      show: { type: 'boolean' },
      list: { type: 'array', prefixItems: [item, item, item] },
    },
  } as const;
  const load = {
    kind: 'load',
    value: { show: true, list: [{ v: 'old' }] },
  } as const;
  const addressesOf = (node: FieldNode): string[] => [
    node.path,
    ...(node.children ?? []).flatMap(addressesOf),
  ];
  // A tuple place without a value holds no field.
  const loaded = compareSelectedFieldHistory(
    schema,
    [load],
    runOnWaveReference,
  );
  expect(addressesOf(loaded).sort()).toStrictEqual([
    '',
    '/list',
    '/list/0',
    '/list/0/v',
    '/show',
  ]);
  const root = compareSelectedFieldHistory(
    schema,
    [
      load,
      { path: '/show', value: false },
      { kind: 'insert', path: '/list', index: 0, value: {} },
      { path: '', value },
    ],
    runOnWaveReference,
  );
  expect(addressesOf(root).sort()).toStrictEqual(['', '/list', '/show']);
  // An empty list is left out of the published value, and the field itself holds it.
  expect(root.value).toStrictEqual({ show: true });
  expect(root.find('/list')?.value).toStrictEqual([]);
  expect(root.find('/list')?.source).toStrictEqual([]);
  expect(root.inactiveValues).toStrictEqual([]);
  const twin = compareSelectedFieldHistory(
    schema,
    [{ kind: 'load', value }],
    runOnWaveReference,
  );
  expect(root.outputValue).toStrictEqual(twin.outputValue);
});

it.each(['scalar', null])('replaces array children through %s', (other) => {
  compareBranchUnionSequence(
    { type: ['array', 'string', 'null'], items: { type: 'string' } },
    [
      { kind: 'load', value: ['overwritten'] },
      { path: '', value: other },
      { path: '', value: [] },
    ],
  );
});

it('replaces named children when a whole array is written over an object', () => {
  compareBranchUnionSequence(
    {
      type: ['object', 'array'],
      properties: { a: { type: 'string' } },
      items: { type: 'number' },
    },
    [
      { kind: 'load', value: { a: 'overwritten' } },
      { path: '', value: [1] },
      { path: '', value: {} },
    ],
  );
});

it('drops an overwritten position source and reads the written one under both folds', () => {
  compareSelectedFieldHistory(
    {
      type: 'object',
      properties: {
        scalar: { type: 'boolean' },
        values: {
          type: 'array',
          allOf: [
            {
              controls: { active: '!../scalar' },
              items: { type: 'array', items: { type: 'string' } },
            },
            { controls: { active: '../scalar' }, items: { type: 'string' } },
          ],
        },
      },
    },
    [
      { kind: 'load', value: { scalar: false, values: [['overwritten']] } },
      { path: '', value: { scalar: true, values: ['scalar'] } },
      { path: '/scalar', value: false },
    ],
    runOnWaveReference,
  );
});

it('keeps a child hidden by its own condition across a whole replacement', () => {
  compareBranchUnionSequence(
    {
      type: 'object',
      properties: {
        on: { type: 'boolean' },
        value: {
          type: ['object', 'array'],
          properties: {
            live: { type: 'string' },
            hidden: { type: 'string', controls: { active: '../../on' } },
          },
          items: { type: 'number' },
        },
      },
    },
    [
      {
        kind: 'load',
        value: { on: true, value: { live: 'old', hidden: 'kept' } },
      },
      { path: '/on', value: false },
      { path: '/value', value: [1] },
      { path: '/value', value: {} },
      { path: '/on', value: true },
    ],
  );
});

it('drops a hidden grandchild inside a removed array member', () => {
  const schema = {
    type: 'object',
    properties: {
      on: { type: 'boolean' },
      value: {
        type: ['object', 'array'],
        properties: {
          rows: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                hidden: { type: 'string', controls: { active: '#/on' } },
                live: { type: 'string' },
              },
            },
          },
        },
        items: { type: 'number' },
      },
    },
  } as const;
  const operations = [
    {
      kind: 'load',
      value: { on: true, value: { rows: [{ hidden: 'kept', live: 'old' }] } },
    },
    { path: '/on', value: false },
    { path: '/value', value: [1] },
    { path: '/value', value: { rows: [{}] } },
    { path: '/on', value: true },
  ] as const;
  let result = step(schema, undefined, operations[0]);
  for (const operation of operations.slice(1))
    result = step(schema, result.state, operation);
  expect(result.readings.get('/value/rows/0/hidden')?.value).toBeUndefined();
  expect(result.readings.get('/value/rows/0/live')?.value).toBeUndefined();
  compareBranchUnionSequence(schema, operations, {
    value: { on: true, value: { rows: [{}] } },
  });
});

it.each([
  {
    kind: 'array',
    item: {
      type: 'array',
      prefixItems: [
        { type: 'string', controls: { active: '#/on' } },
        { type: 'string' },
      ],
    },
    initial: ['kept', 'old'],
    hidden: '/values/0/0',
    live: '/values/0/1',
  },
  {
    kind: 'object',
    item: {
      type: 'object',
      properties: {
        hidden: { type: 'string', controls: { active: '#/on' } },
        live: { type: 'string' },
      },
    },
    initial: { hidden: 'kept', live: 'old' },
    hidden: '/values/0/hidden',
    live: '/values/0/live',
  },
] as const)(
  'reopens a replaced $kind item with fresh descendants',
  ({ item, initial, hidden, live }) => {
    const schema = {
      type: 'object',
      properties: {
        on: { type: 'boolean' },
        scalar: { type: 'boolean' },
        values: {
          type: 'array',
          allOf: [
            { controls: { active: '!../scalar' }, items: item },
            { controls: { active: '../scalar' }, items: { type: 'string' } },
          ],
        },
      },
    } as const;
    const operations = [
      {
        kind: 'load',
        value: { on: true, scalar: false, values: [initial] },
      },
      { path: '/on', value: false },
      { path: '', value: { on: false, scalar: true, values: ['scalar'] } },
      { path: '/scalar', value: false },
      { path: '/on', value: true },
    ] as const;
    let result = step(schema, undefined, operations[0]);
    expect(result.readings.get(hidden)?.value).toBe('kept');
    for (const operation of operations.slice(1))
      result = step(schema, result.state, operation);
    expect(result.readings.get(hidden)?.value).toBeUndefined();
    expect(result.readings.get(live)?.value).toBeUndefined();
    compareSelectedFieldHistory(schema, operations, runOnWaveReference);
  },
);
