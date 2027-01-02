import { expect, it } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import { WriteOption } from '../../../foundations/types/value';
import type { BlueprintSchema } from '../../../structures/blueprint';
import { dispatchMount, dispatchSetValue } from '../../dispatch';
import { getDispatchNode } from './fixtures/getDispatchNode';
import { readInactiveValuesAt } from './fixtures/readInactiveValuesAt';
import {
  hasRetainedSlotOwnSource,
  readRetainedSlotSource,
} from './fixtures/readRetainedSlotSource';

it('keeps no source for an array written while hidden and drops it on entry', () => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      list: {
        type: 'array',
        controls: { active: '../open' },
        allOf: [
          { controls: { active: false }, prefixItems: [{ type: 'number' }] },
          { controls: { active: false }, prefixItems: [{ type: 'string' }] },
        ],
      },
    },
  });
  dispatchMount(root, { open: false });
  dispatchSetValue(root, { open: false, list: [7, 'tail'] });
  expect(root.__outputValue__).toEqual({ open: false, list: [7, 'tail'] });
  expect(readRetainedSlotSource(root, '/list', 'array')).toBeUndefined();
  expect(readRetainedSlotSource(root, '/list/0', 'number')).toBeUndefined();
  expect(readInactiveValuesAt(root, '')).toEqual([]);
  dispatchSetValue(getDispatchNode(root, 'open'), true);
  expect(getDispatchNode(root, 'list').__outputValue__).toBeUndefined();
  expect(getDispatchNode(root, 'list').__value__).toBeUndefined();
});

it('keeps writes under a hidden host as undeclared keys and drops them on entry', () => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      a: { type: 'boolean' },
      b: { type: 'boolean' },
      host: {
        type: 'object',
        controls: { active: '../open' },
        properties: {
          list: {
            type: 'array',
            allOf: [
              { controls: { active: '../../a' }, items: { type: 'number' } },
              { controls: { active: '../../b' }, items: { type: 'string' } },
            ],
          },
        },
      },
    },
  });
  dispatchMount(root, { open: false, a: false, b: false });
  dispatchSetValue(root, {
    open: false,
    a: false,
    b: false,
    host: { list: [7, 71], extra: 'kept' },
  });
  expect(root.__outputValue__).toEqual({
    open: false,
    a: false,
    b: false,
    host: { list: [7, 71], extra: 'kept' },
  });
  expect(
    readRetainedSlotSource(root, '/host/list/1', 'number'),
  ).toBeUndefined();
  dispatchSetValue(root, { host: { list: [8] } }, WriteOption.Merge);
  expect(hasRetainedSlotOwnSource(root, '/host/list/1', 'number')).toBe(false);
  expect(
    readRetainedSlotSource(root, '/host/list/0', 'number'),
  ).toBeUndefined();
  expect(readRetainedSlotSource(root, '/host/list', 'array')).toBeUndefined();
  expect(root.__outputValue__).toEqual({
    open: false,
    a: false,
    b: false,
    host: { list: [8], extra: 'kept' },
  });
  dispatchSetValue(getDispatchNode(root, 'a'), true);
  dispatchSetValue(getDispatchNode(root, 'open'), true);
  expect(root.__outputValue__).toEqual({
    open: true,
    a: true,
    b: false,
  });
});

it.each([
  { keyword: 'items', layout: 'direct', reversed: false, bFirst: false },
  { keyword: 'items', layout: 'direct', reversed: false, bFirst: true },
  { keyword: 'items', layout: 'direct', reversed: true, bFirst: false },
  { keyword: 'items', layout: 'direct', reversed: true, bFirst: true },
  { keyword: 'items', layout: 'object', reversed: false, bFirst: false },
  { keyword: 'items', layout: 'object', reversed: false, bFirst: true },
  { keyword: 'items', layout: 'object', reversed: true, bFirst: false },
  { keyword: 'items', layout: 'object', reversed: true, bFirst: true },
  { keyword: 'items', layout: 'array', reversed: false, bFirst: false },
  { keyword: 'items', layout: 'array', reversed: false, bFirst: true },
  { keyword: 'items', layout: 'array', reversed: true, bFirst: false },
  { keyword: 'items', layout: 'array', reversed: true, bFirst: true },
  { keyword: 'prefixItems', layout: 'direct', reversed: false, bFirst: false },
  { keyword: 'prefixItems', layout: 'direct', reversed: false, bFirst: true },
  { keyword: 'prefixItems', layout: 'direct', reversed: true, bFirst: false },
  { keyword: 'prefixItems', layout: 'direct', reversed: true, bFirst: true },
  { keyword: 'prefixItems', layout: 'object', reversed: false, bFirst: false },
  { keyword: 'prefixItems', layout: 'object', reversed: false, bFirst: true },
  { keyword: 'prefixItems', layout: 'object', reversed: true, bFirst: false },
  { keyword: 'prefixItems', layout: 'object', reversed: true, bFirst: true },
  { keyword: 'prefixItems', layout: 'array', reversed: false, bFirst: false },
  { keyword: 'prefixItems', layout: 'array', reversed: false, bFirst: true },
  { keyword: 'prefixItems', layout: 'array', reversed: true, bFirst: false },
  { keyword: 'prefixItems', layout: 'array', reversed: true, bFirst: true },
])(
  '$keyword $layout drops a list written while hidden on entry, reversed=$reversed B-first=$bFirst',
  ({ keyword, layout, reversed, bFirst }) => {
    const gate = layout === 'direct' ? '../' : '../../';
    const declarations: BlueprintSchema[] = (['number', 'string'] as const).map(
      (type) => ({
        controls: { active: gate + (type === 'number' ? 'a' : 'b') },
        ...(layout === 'object'
          ? { properties: { v: { type } } }
          : {
              [layout === 'direct' ? keyword : 'items']:
                layout === 'direct' && keyword === 'prefixItems'
                  ? [{ type }]
                  : { type },
            }),
      }),
    );
    if (reversed) declarations.reverse();
    const child: BlueprintSchema = {
      type: layout === 'object' ? 'object' : 'array',
      allOf: declarations,
    };
    const list: BlueprintSchema =
      layout === 'direct'
        ? child
        : {
            type: 'array',
            [keyword]: keyword === 'items' ? child : [child],
          };
    const { root } = createDispatchTree({
      type: 'object',
      properties: {
        open: { type: 'boolean' },
        a: { type: 'boolean' },
        b: { type: 'boolean' },
        list: { ...list, controls: { active: '../open' } },
      },
    });
    dispatchMount(root, { open: false, a: false, b: false, list: [] });
    const input =
      layout === 'direct' ? [7] : layout === 'object' ? [{ v: 7 }] : [[7]];
    dispatchSetValue(root, { open: false, a: false, b: false, list: input });
    const path =
      layout === 'direct'
        ? '/list/0'
        : layout === 'object'
          ? '/list/0/v'
          : '/list/0/0';
    expect(readRetainedSlotSource(root, path)).toBeUndefined();
    expect(root.__outputValue__).toEqual({
      open: false,
      a: false,
      b: false,
      list: input,
    });
    for (const enabled of [bFirst, !bFirst]) {
      dispatchSetValue(getDispatchNode(root, enabled ? 'a' : 'b'), false);
      dispatchSetValue(getDispatchNode(root, enabled ? 'b' : 'a'), true);
      dispatchSetValue(getDispatchNode(root, 'open'), true);
      expect(getDispatchNode(root, 'list').__outputValue__).toBeUndefined();
      expect(getDispatchNode(root, 'list').__value__).toEqual([]);
      expect(hasRetainedSlotOwnSource(root, path)).toBe(false);
    }
  },
);

it.each([false, true])(
  'drops a list written while hidden with its length and tail, reversed=%s',
  (reversed) => {
    const fragments: BlueprintSchema[] = [
      { controls: { active: '../a' }, prefixItems: [{ type: 'number' }] },
      { controls: { active: '../b' }, prefixItems: [{ type: 'string' }] },
    ];
    if (reversed) fragments.reverse();
    const { root } = createDispatchTree({
      type: 'object',
      properties: {
        open: { type: 'boolean' },
        a: { type: 'boolean' },
        b: { type: 'boolean' },
        list: {
          type: 'array',
          controls: { active: '../open' },
          allOf: fragments,
        },
      },
    });
    const tail = ['tail', { extra: true }];
    dispatchMount(root, { open: false, a: false, b: false, list: [] });
    dispatchSetValue(root, {
      open: false,
      a: false,
      b: false,
      list: [7, ...tail],
    });
    expect(readRetainedSlotSource(root, '/list/0')).toBeUndefined();
    dispatchSetValue(getDispatchNode(root, reversed ? 'a' : 'b'), true);
    dispatchSetValue(getDispatchNode(root, 'open'), true);
    expect(getDispatchNode(root, 'list').__outputValue__).toBeUndefined();
    expect(getDispatchNode(root, 'list').__itemCount__).toBe(0);
    dispatchSetValue(getDispatchNode(root, reversed ? 'a' : 'b'), false);
    dispatchSetValue(getDispatchNode(root, reversed ? 'b' : 'a'), true);
    expect(getDispatchNode(root, 'list').__outputValue__).toBeUndefined();
  },
);

it.each([false, true])(
  'keeps the length and tail of a list loaded while hidden, reversed=%s',
  (reversed) => {
    const fragments: BlueprintSchema[] = [
      { controls: { active: '../a' }, prefixItems: [{ type: 'number' }] },
      { controls: { active: '../b' }, prefixItems: [{ type: 'string' }] },
    ];
    if (reversed) fragments.reverse();
    const { root } = createDispatchTree({
      type: 'object',
      properties: {
        open: { type: 'boolean' },
        a: { type: 'boolean' },
        b: { type: 'boolean' },
        list: {
          type: 'array',
          controls: { active: '../open' },
          allOf: fragments,
        },
      },
    });
    const tail = ['tail', { extra: true }];
    dispatchMount(root, {
      open: false,
      a: false,
      b: false,
      list: [7, ...tail],
    });
    dispatchSetValue(getDispatchNode(root, 'b'), true);
    dispatchSetValue(getDispatchNode(root, 'open'), true);
    // The place only a fragment declares arrives empty, and the undeclared places keep what was loaded.
    expect(getDispatchNode(root, 'list').__value__).toEqual([
      undefined,
      ...tail,
    ]);
    dispatchSetValue(getDispatchNode(root, 'b'), false);
    dispatchSetValue(getDispatchNode(root, 'a'), true);
    expect(getDispatchNode(root, 'list').__value__).toEqual([
      undefined,
      ...tail,
    ]);
  },
);
