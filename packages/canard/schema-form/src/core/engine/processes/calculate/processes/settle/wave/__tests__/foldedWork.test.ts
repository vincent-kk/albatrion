import { expect, it, vi } from 'vitest';

import { SetValueOption } from '@/schema-form/core';
import {
  type FieldNode,
  buildFieldNodeTree,
  mountFieldNode,
} from '@/schema-form/core/surface';

import type * as finding from '../../../../structures/state/utils/address/findLiveChild';
import type * as installing from '../../utils/install/installAt';
import type * as hiding from '../../utils/install/storeHidden';
import type * as comparing from '../utils/install/installProposal/countChangedNames';
import type * as folding from '../utils/install/proposal/foldWrite';

/** How often each part of the fold ran, and how often a hidden address was stored. */
const none = vi.hoisted(() => ({ fold: 0, compare: 0, install: 0, find: 0, hide: 0 }));
const calls = vi.hoisted(() => ({ ...none }));
vi.mock('../../utils/install/storeHidden', async (load) => {
  const { storeHidden } = await load<typeof hiding>();
  return {
    storeHidden: (...call: Parameters<typeof storeHidden>) => {
      calls.hide++;
      storeHidden(...call);
    },
  };
});
vi.mock(
  '../../../../structures/state/utils/address/findLiveChild',
  async (load) => {
    const { findLiveChild } = await load<typeof finding>();
    return {
      findLiveChild: (...call: Parameters<typeof findLiveChild>) => {
        calls.find++;
        return findLiveChild(...call);
      },
    };
  },
);
vi.mock('../utils/install/proposal/foldWrite', async (load) => {
  const { foldWrite } = await load<typeof folding>();
  return {
    foldWrite: (...call: Parameters<typeof foldWrite>) => {
      calls.fold++;
      return foldWrite(...call);
    },
  };
});
vi.mock('../utils/install/installProposal/countChangedNames', async (load) => {
  const { countChangedNames } = await load<typeof comparing>();
  return {
    countChangedNames: (...call: Parameters<typeof countChangedNames>) => {
      calls.compare++;
      return countChangedNames(...call);
    },
  };
});
vi.mock('../../utils/install/installAt', async (load) => {
  const { installAt } = await load<typeof installing>();
  return {
    installAt: (...call: Parameters<typeof installAt>) => {
      calls.install++;
      installAt(...call);
    },
  };
});

const number = { type: 'number' };
const open = (schema: object, initial: object) => {
  const root = buildFieldNodeTree({
    jsonSchema: { type: 'object', ...schema } as any,
    defaultValue: initial,
  }) as unknown as FieldNode;
  mountFieldNode(root);
  Object.assign(calls, none);
  return root;
};
/** A field whose handler returns the entries while it is 1. */
const at1 = (entries: unknown) => ({
  ...number,
  controls: {
    inject: (value: unknown) => (value === 1 ? entries : undefined),
  },
});

it('looks up no field beside the written one when the objects around it are missing', () => {
  const counts = [3, 30].map((width) => {
    const wide = Object.fromEntries(
      Array.from({ length: width }, (_, index) => ['f' + index, number]),
    );
    const inside = { type: 'object', properties: wide };
    const o = { type: 'object', properties: { ...wide, inside } };
    const root = open({ properties: { s: at1({ '/o/inside/f0': 5 }), o } }, {});
    root.find('/s')!.setValue(1);
    expect(root.find('/o')!.value).toEqual({ inside: { f0: 5 } });
    return calls.find;
  });
  expect(counts[1]).toBe(counts[0]);
});

it('compares only the entries that no later one replaced', () => {
  const t = { u: 1, w: { v: 2 } };
  const entries = [
    ['/o/t/u', 5],
    ['/o/t/w/v', 6],
    ['/o/t', 7],
    ['/o/t', { ...t }],
    ['/o/k', 8],
  ];
  const root = open(
    { properties: { s: at1(entries), o: { type: 'object', properties: {} } } },
    { o: { t } },
  );
  root.find('/s')!.setValue(1);
  expect(root.find('/o')!.value).toEqual({ t, k: 8 });
  expect(calls).toMatchObject({ fold: 5, compare: 2 });
});

it('installs no value a field has already', () => {
  const rows = [{ a: 1 }, { a: 2 }];
  const items = { type: 'object', properties: { a: number } };
  const root = open(
    {
      properties: { s: at1({ '/rows': rows }), rows: { type: 'array', items } },
    },
    { rows },
  );
  root.find('/s')!.setValue(1);
  expect(root.find('/rows')!.value).toEqual(rows);
  expect(calls).toMatchObject({ fold: 1, install: 1 });
});

/** A handler elsewhere in the form does not change how the result of a formula is stored. */
it.each([
  ['alone', {}],
  ['beside a handler', { other: at1({}) }],
])('stores the negative zero of a formula %s', (_, more) => {
  const d = { ...number, controls: { derived: '../s * 0' } };
  const root = open({ properties: { s: number, d, ...more } }, { s: 1 });
  root.find('/s')!.setValue(-1);
  expect((root.outputValue as { d: number }).d).toBe(-0);
});

it.each([
  ['visits no hidden name', 'hi', 0],
  ['ends every hidden name of the object it replaces', { f0: 1 }, 30],
])('%s when a text shows its field', (_title, kept, visited) => {
  const names = Object.fromEntries(
    Array.from({ length: 30 }, (_, index) => ['f' + index, number]),
  );
  const p = {
    controls: { active: '/p === "go"' },
    allOf: [
      { items: number },
      { properties: names },
      { type: ['object', 'array', 'string'] },
    ],
  };
  const root = open({ properties: { a: number, p } }, { a: 0, p: kept });
  root.setValue({ p: 'go' }, SetValueOption.Merge);
  expect(root.value).toEqual({ a: 0, p: 'go' });
  expect(calls.hide).toBe(visited);
});
