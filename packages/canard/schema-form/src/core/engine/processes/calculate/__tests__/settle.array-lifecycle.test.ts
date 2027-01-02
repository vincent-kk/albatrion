import { describe, expect, it, vi } from 'vitest';

import { readRetiredObservation } from '@/schema-form/core/__tests__/fixtures/readRetiredObservation';
import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';
import { mountFieldNode } from '@/schema-form/core/surface';
import { FormErrorCode } from '@/schema-form/errors';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture as writeFieldNode } from '../../../__tests__/fixtures/writeSettlementFixture';
import { readFieldNodeIsMisfit } from '../processes/reflect';
import {
  hasRetainedSlotOwnSource,
  readRetainedSlotSource,
} from './fixtures/readRetainedSlotSource';

// filid:contract settle-array-lifecycle
describe('array settlement lifecycle', () => {
  it('35C-09 and WRITE-036 perish without exit latent or inactive entries', () => {
    const { root } = makeFieldNodeTree(
      { type: 'array', items: { type: 'string' } },
      { snapshot: ['a', 'b'] },
    );
    mountFieldNode(root);
    const perished = root.children![1];
    root.setValue(['x']);
    expect(root.children).toHaveLength(1);
    expect(perished.isActive).toBe(false);
    expect(perished.value).toBe('b');
    expect(perished.defaultValue).toBe('b');
    expect(root.inactiveValues).toEqual([]);
    expect(hasRetainedSlotOwnSource(root, '/1', 'string')).toBe(false);
    root.setValue(['x', 'c']);
    expect(root.children![1]).not.toBe(perished);
    expect(Reflect.get(root.children![1], '__itemKey__')).toBeGreaterThan(
      Reflect.get(perished, '__itemKey__'),
    );
  });

  it('35C-10 captures an inactive array as one host latent and recreates items', () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        items: {
          type: 'array',
          controls: { active: '../flag' },
          items: { type: 'string' },
        },
      },
    });
    root.setValue({ flag: true, items: ['a', 'b'] });
    const former = root.find('/items')!;
    const formerFirst = former.children![0];
    root.find('/flag')?.setValue(false);
    expect(readRetainedSlotSource(root, '/items', 'array')).toEqual(
      root.inactiveValues[0]?.value,
    );
    expect(root.inactiveValues).toEqual([
      { path: '/items', value: ['a', 'b'] },
    ]);
    expect(readRetainedSlotSource(root, '/items', 'array')).toEqual(['a', 'b']);
    expect(Object.isFrozen(root.inactiveValues[0]?.value)).toBe(true);
    root.find('/flag')?.setValue(true);
    expect(root.find('/items')?.value).toEqual(['a', 'b']);
    expect(root.find('/items')).not.toBe(former);
    expect(root.find('/items')?.children?.[0]).not.toBe(formerFirst);
  });

  it('38C-02 captures source item trees and folds latent children into one host', () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        showHost: { type: 'boolean' },
        items: {
          type: 'array',
          controls: { active: '../showHost' },
          items: {
            type: 'object',
            properties: {
              show: { type: 'boolean' },
              visible: { type: 'string', default: 'fill' },
              hidden: { type: 'string', controls: { active: '../show' } },
              nested: {
                type: 'object',
                properties: {
                  leaf: { type: 'string' },
                },
              },
              nestedArray: {
                type: 'array',
                prefixItems: [{ type: 'string' }],
                items: false,
              },
            },
          },
        },
      },
    });
    root.setValue({
      showHost: true,
      items: [
        {
          show: true,
          visible: 'v',
          hidden: 'secret',
          nested: null,
          nestedArray: ['first', 'tail'],
          extra: 9,
        },
        {},
      ],
    });
    root.find('/items/1/visible')?.setValue(undefined);
    root.find('/items/0/show')?.setValue(false);
    expect(root.find('/items/0/hidden')).toBeNull();
    root.find('/showHost')?.setValue(false);
    const sourceTree = [
      {
        show: false,
        visible: 'v',
        hidden: 'secret',
        nested: null,
        nestedArray: ['first', 'tail'],
        extra: 9,
      },
      {},
    ];
    expect(readRetainedSlotSource(root, '/items', 'array')).toEqual(
      root.inactiveValues[0]?.value,
    );
    expect(readRetainedSlotSource(root, '/items', 'array')).toEqual(sourceTree);
    expect(root.inactiveValues).toEqual([
      { path: '/items', value: sourceTree },
    ]);
    root.find('/showHost')?.setValue(true);
    expect(root.find('/items')?.value).toEqual([
      {
        show: false,
        visible: 'v',
        nestedArray: ['first', 'tail'],
        extra: 9,
      },
      { visible: 'fill' },
    ]);
    root.find('/items/0/show')?.setValue(true);
    expect(root.find('/items/0/hidden')?.value).toBe('secret');
  });

  it('47C-01 keeps nested array slot counts across host exit and re-entry', () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        showHost: { type: 'boolean' },
        items: {
          type: 'array',
          controls: { active: '../showHost' },
          items: {
            type: 'array',
            items: { type: 'object', properties: { a: { type: 'string' } } },
          },
        },
      },
    });
    const items = [[{}, {}], [{ a: 'y' }]];
    root.setValue({ showHost: true, items });
    expect(root.find('/items')?.value).toEqual(items);
    root.find('/showHost')?.setValue(false);
    expect(root.inactiveValues).toEqual([{ path: '/items', value: items }]);
    root.find('/showHost')?.setValue(true);
    expect(root.find('/items')?.value).toEqual(items);
  });

  it('35C-09 drops latent and declaration paths below a perished item', () => {
    const { root } = makeFieldNodeTree(
      {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            show: { type: 'boolean' },
            hidden: { type: 'string', controls: { active: '../show' } },
          },
        },
      },
      { snapshot: [{ show: true }, { show: false, hidden: 'secret' }] },
    );
    mountFieldNode(root);
    const old = root.children![1];
    expect(old.inactiveValues).toEqual([
      { path: '/1/hidden', value: 'secret' },
    ]);
    root.setValue([{ show: true }]);
    expect(old.inactiveValues).toEqual([
      { path: '/1/hidden', value: 'secret' },
    ]);
    expect(
      root.inactiveValues.every(({ path }) => !path.startsWith('/1/')),
    ).toBe(true);
  });

  it('35C-10 retains a gated-out item source when its array host exits', () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        showItem: { type: 'boolean' },
        showHost: { type: 'boolean' },
        items: {
          type: 'array',
          controls: { active: '../showHost' },
          items: { type: 'string', controls: { active: '../../showItem' } },
        },
      },
    });
    root.setValue({ showItem: true, showHost: true, items: ['a'] });
    root.find('/showItem')?.setValue(false);
    expect(root.find('/items')?.value).toEqual([undefined]);
    root.find('/showHost')?.setValue(false);
    expect(root.inactiveValues).toEqual([{ path: '/items', value: ['a'] }]);
    root.find('/showHost')?.setValue(true);
    root.find('/showItem')?.setValue(true);
    expect(root.find('/items')?.value).toEqual(['a']);
  });

  it('35C-10 preserves a gated-out object item through whole host latent', () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        showItem: { type: 'boolean' },
        showHost: { type: 'boolean' },
        items: {
          type: 'array',
          controls: { active: '../showHost' },
          items: {
            type: 'object',
            controls: { active: '../../showItem' },
            properties: { a: { type: 'string' } },
          },
        },
      },
    });
    root.setValue({ showItem: true, showHost: true, items: [{ a: 'A' }] });
    root.find('/showItem')?.setValue(false);
    root.find('/showHost')?.setValue(false);
    expect(root.inactiveValues).toEqual([
      { path: '/items', value: [{ a: 'A' }] },
    ]);
    root.find('/showHost')?.setValue(true);
    root.find('/showItem')?.setValue(true);
    expect(root.find('/items')?.value).toEqual([{ a: 'A' }]);
  });

  it('35C-10 bounds recursive item latent capture by stored source paths', () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      $defs: {
        Node: {
          type: 'object',
          properties: {
            hasChild: { type: 'boolean' },
            child: {
              $ref: '#/$defs/Node',
              controls: { active: '../hasChild === true' },
            },
          },
        },
      },
      properties: {
        showItem: { type: 'boolean' },
        showHost: { type: 'boolean' },
        items: {
          type: 'array',
          controls: { active: '../showHost' },
          items: {
            $ref: '#/$defs/Node',
            controls: { active: '../../showItem' },
          },
        },
      },
    });
    root.setValue({
      showItem: true,
      showHost: true,
      items: [{ hasChild: false }],
    });
    root.find('/showItem')?.setValue(false);
    root.find('/showHost')?.setValue(false);
    expect(root.inactiveValues).toEqual([
      { path: '/items', value: [{ hasChild: false }] },
    ]);
  });

  it('35C-05 fills the array in the write that applies a fragment', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        items: {
          type: 'array',
          default: ['filled'],
          items: { type: 'string' },
        },
      },
      allOf: [
        {
          controls: { active: './flag === true' },
          properties: { a: { type: 'string' } },
        },
      ],
    });
    expect(() =>
      writeFieldNode(
        root,
        { flag: true, a: 0 },
        FieldNodeWriteKind.CallerReplace,
        WriteOption.Overwrite,
      ),
    ).not.toThrow();
    expect(root.runtime.diagnostics).toMatchObject({ status: 'stable' });
    expect(root.__childrenByName__?.items?.__itemCount__).toBe(1);
    expect(root.__childrenByName__?.items?.children).toEqual([
      expect.objectContaining({ path: '/items/0', source: 'filled' }),
    ]);
    expect(
      readRetiredObservation(root.__childrenByName__?.items, '__nextItemKey__'),
    ).toBeGreaterThan(0);
  });

  it('35C-05 keeps existing item references through automatic array growth', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        a: { type: ['string', 'boolean'] },
        flag: { type: 'boolean' },
        source: {
          type: 'string',
          default: 'fill',
          controls: {
            active: '../flag',
            inject: () => ({
              '../items': ['injected', 'new', 'tail'],
              '../tuple': ['changed', 'new-tail'],
            }),
          },
        },
        items: {
          type: 'array',
          prefixItems: [{ type: 'string' }, { type: 'string' }],
          items: false,
        },
        tuple: {
          type: 'array',
          prefixItems: [{ type: 'string' }],
          items: false,
        },
      },
      allOf: [
        {
          controls: { active: './a === "0"' },
          properties: { a: { type: 'boolean' } },
        },
        {
          controls: { active: './a !== "0"' },
          properties: { a: { type: 'string' } },
        },
      ],
    });
    writeFieldNode(
      root,
      { a: 'stable', flag: false, items: ['before'], tuple: ['kept', 'extra'] },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    const host = root.__childrenByName__!.items;
    const first = host.children![0];
    const tuple = root.__childrenByName__!.tuple;
    const tupleFirst = tuple.children![0];
    const previousExtras = tuple.extras;
    const before = root.__value__;
    expect(() =>
      writeFieldNode(
        root,
        { a: 0, flag: true, items: ['before'], tuple: ['kept', 'extra'] },
        FieldNodeWriteKind.CallerReplace,
        WriteOption.Overwrite,
      ),
    ).toThrow(expect.objectContaining({ code: FormErrorCode.BudgetExceeded }));
    expect(root.__value__).toEqual(before);
    expect(host.children).toHaveLength(1);
    expect(host.children![0]).toBe(first);
    expect(tuple.children![0]).toBe(tupleFirst);
    expect(tuple.extras).toEqual(['extra']);

    writeFieldNode(
      root.__childrenByName__!.flag,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.runtime.diagnostics).toMatchObject({ status: 'stable' });
    expect(host.children).toEqual([
      expect.objectContaining({ path: '/items/0', source: 'injected' }),
      expect.objectContaining({ path: '/items/1', source: 'new' }),
    ]);
    expect(host.children![0]).toBe(first);
    expect(host.extras).toEqual(['tail']);
    expect(readRetiredObservation(host, '__nextItemKey__')).toBeGreaterThan(
      readRetiredObservation(first, '__itemKey__')! + 1,
    );
    expect(tuple.children![0]).toBe(tupleFirst);
    expect(tuple.__itemCount__).toBe(2);
    expect(tuple.extras).not.toBe(previousExtras);
    expect(tuple.extras).toEqual(['new-tail']);
  });

  it('35C-05 detaches the item removed by an automatic write', () => {
    const inject = vi.fn(() => ({ '../items': [{ name: 'x' }] }));
    const { root } = createTestTree({
      type: 'object',
      properties: {
        a: { type: ['string', 'boolean'] },
        flag: { type: 'boolean' },
        source: {
          type: 'string',
          default: 'fill',
          controls: {
            active: '../flag',
            inject: inject,
          },
        },
        items: {
          type: 'array',
          items: {
            type: 'object',
            properties: { name: { type: 'string' } },
          },
        },
      },
      allOf: [
        {
          controls: { active: './a === "0"' },
          properties: { a: { type: 'boolean' } },
        },
        {
          controls: { active: './a !== "0"' },
          properties: { a: { type: 'string' } },
        },
      ],
    });
    const write = (value: object) =>
      writeFieldNode(
        root,
        value,
        FieldNodeWriteKind.CallerReplace,
        WriteOption.Overwrite,
      );
    write({ a: 'stable', flag: false, items: [{ name: 'x' }, { name: 'y' }] });
    expect(inject).not.toHaveBeenCalled();
    const host = root.__childrenByName__!.items;
    const item = host.children![1];
    const name = item.__childrenByName__!.name;
    // `a` reads as "0" under one fragment and as a boolean under the other, so no wave is the last one.
    const before = root.__value__;
    expect(() =>
      write({ a: 0, flag: true, items: [{ name: 'x' }, { name: 'y' }] }),
    ).toThrow(expect.objectContaining({ code: FormErrorCode.BudgetExceeded }));
    expect(root.__value__).toEqual(before);
    expect(host.children![1]).toBe(item);
    expect(item.__childrenByName__!.name).toBe(name);
    expect([item.isDetached, name.isDetached]).toEqual([false, false]);

    inject.mockClear();
    writeFieldNode(
      root.__childrenByName__!.flag,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(inject).toHaveBeenCalledOnce();
    expect(host.__value__).toEqual([{ name: 'x' }]);
    expect(root.runtime.diagnostics).toMatchObject({ status: 'stable' });
    expect(host.children![1]).toBeUndefined();
    expect(item.isDetached).toBe(true);
    expect(name.isDetached).toBe(true);
    const itemReads = item.__detachedReads__;
    const nameReads = name.__detachedReads__;
    expect(itemReads?.isMisfit).toBe(false);
    expect(nameReads?.isMisfit).toBe(false);
    write({
      a: 'stable',
      flag: false,
      items: [{ name: 'x' }, { name: { bad: true } }],
    });
    const nextName = host.children![1].__childrenByName__!.name;
    expect(nextName).not.toBe(name);
    expect(readFieldNodeIsMisfit(nextName)).toBe(true);
    expect(readFieldNodeIsMisfit(name)).toBe(false);
    write({ a: 'stable', flag: false, items: [{ name: 'x' }] });
    expect(nextName.isDetached).toBe(true);
    expect(readFieldNodeIsMisfit(nextName)).toBe(true);
    expect(item.__detachedReads__).toBe(itemReads);
    expect(name.__detachedReads__).toBe(nameReads);
    expect(readFieldNodeIsMisfit(name)).toBe(false);
  });

  it('35C-08 gates out an item as an exit while retaining its array slot', () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        items: {
          type: 'array',
          items: { type: 'string', controls: { active: '../../flag' } },
        },
      },
    });
    root.setValue({ flag: true, items: ['a'] });
    const former = root.find('/items/0')!;
    root.find('/flag')?.setValue(false);
    expect(root.find('/items')?.children).toEqual([]);
    expect(root.find('/items')?.value).toEqual([undefined]);
    expect(former.isActive).toBe(false);
    expect(readRetainedSlotSource(root, '/items/0', 'string')).toBe('a');
    root.find('/items')?.setValue([]);
    expect(hasRetainedSlotOwnSource(root, '/items/0', 'string')).toBe(false);
  });
});
