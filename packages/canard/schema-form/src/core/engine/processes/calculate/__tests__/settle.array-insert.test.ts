import { readRetiredObservation } from '@/schema-form/core/__tests__/fixtures/readRetiredObservation';

import { describe, expect, it } from 'vitest';

import type { TestFieldNode } from '@/schema-form/core/__tests__/fixtures/testFieldNode';
import { isTestFieldNode } from '@/schema-form/core/__tests__/fixtures/testFieldNode';
import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';
import type {
  BlueprintSchema,
} from '@/schema-form/core/engine/structures/blueprint';
import { FieldNodeEventType } from '@/schema-form/core/engine/structures/record';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';
import {
  dispatchInsert,
  dispatchPush,
  dispatchResetSubtree,
  dispatchSetValue,
  readFieldNodeRevision,
} from '@/schema-form/core/engine/processes/dispatch';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { settleFieldNodeItems as arrangeFieldNodeItems } from '../processes/translate';
import { readFieldNodeDefaultValue } from '../processes/reflect';
import { compareArrayAppend } from './fixtures/compareArrayAppend';
import { compareArrayInsert } from './fixtures/compareArrayInsert';
import { readRetainedSlotSource } from './fixtures/readRetainedSlotSource';
import { runArrayWrite } from './fixtures/runArrayWrite';
import type { ArrayWriteRun } from './fixtures/runArrayWrite';
import { writeSettlementFixture as writeFieldNode } from '../../../__tests__/fixtures/writeSettlementFixture';

/** Item nodes, keys, names and paths of a run's root array after its write. */
const itemsOf = (run: ArrayWriteRun) =>
  (run.root.children ?? []).map((item) => ({
    item,
    key: readRetiredObservation(item, '__itemKey__'),
    name: item.name,
    path: item.path,
  }));

/**
 * Assert NODE-051 for an insert at `index`: the prefix keeps nodes and keys,
 * the inserted position is a new node with a new key, and the tail keeps nodes and keys
 * while only its names and paths move one position back.
 */
const expectInsertIdentity = (run: ArrayWriteRun, index: number) => {
  const items = itemsOf(run);
  expect(items).toHaveLength(run.before.length + 1);
  for (let position = 0; position < items.length; position++) {
    const { item, key, name, path } = items[position];
    expect(name).toBe('' + position);
    expect(path).toBe('/' + position);
    expect(item.__parent__).toBe(run.root);
    if (position === index) {
      expect(run.before).not.toContain(item);
      expect(key).toBeGreaterThan(Math.max(-1, ...run.keys.map(Number)));
      continue;
    }
    const from = position < index ? position : position - 1;
    expect(item).toBe(run.before[from]);
    expect(key).toBe(run.keys[from]);
  }
};

const STRINGS: BlueprintSchema = { type: 'array', items: { type: 'string' } };
const OBJECTS: BlueprintSchema = {
  type: 'array',
  items: {
    type: 'object',
    properties: {
      n: { type: 'string' },
      tags: { type: 'array', items: { type: 'string' } },
    },
  },
};

// filid:contract settle-array-insert
describe('array insert', () => {
  describe('matches the whole write of the same array', () => {
    it('NODE-051 inserts in the middle with equal values, output values, deliveries and host revisions', () => {
      const { inserted, whole, observe, defaults } = compareArrayInsert(
        STRINGS,
        ['a', 'b', 'c'],
        1,
        'x',
      );
      expect(inserted.result).toBe(4);
      expect(inserted.root.__value__).toEqual(['a', 'x', 'b', 'c']);
      expect(observe(inserted)).toEqual(observe(whole));
      expect(inserted.root.__revisionLedger__).toEqual(
        whole.root.__revisionLedger__,
      );
      expectInsertIdentity(inserted, 1);
      expect(defaults).toEqual([
        ['', ['a', 'b', 'c']],
        ['/0', 'a'],
        ['/1', 'x'],
        ['/2', 'b'],
        ['/3', 'c'],
      ]);
      const [first, , second, third] = inserted.root.children!;
      expect(readFieldNodeRevision(first, FieldNodeEventType.UpdatePath)).toBe(
        0,
      );
      expect(readFieldNodeRevision(second, FieldNodeEventType.UpdatePath)).toBe(
        1,
      );
      expect(readFieldNodeRevision(third, FieldNodeEventType.UpdatePath)).toBe(
        1,
      );
      expect(first.__revisionLedger__).toEqual(
        whole.root.children![0].__revisionLedger__,
      );
    });

    it('NODE-051 35C-02 inserts at the front and moves nested descendants with their items', () => {
      const input = [
        { n: 'a', tags: ['t'] },
        { n: 'b', tags: [] },
      ];
      const { inserted, whole, observe, defaults } = compareArrayInsert(
        OBJECTS,
        input,
        0,
        { n: 'x', tags: ['y'] },
      );
      const grandchildren = inserted.before.map(
        (item) => item.__childrenByName__?.['n'],
      );
      expect(inserted.result).toBe(3);
      expect(observe(inserted)).toEqual(observe(whole));
      expect(inserted.root.__revisionLedger__).toEqual(
        whole.root.__revisionLedger__,
      );
      expectInsertIdentity(inserted, 0);
      expect(defaults[0]).toEqual(['', input]);
      grandchildren.forEach((grandchild, position) => {
        expect(
          inserted.root.children![position + 1].__childrenByName__?.['n'],
        ).toBe(grandchild);
        expect(grandchild?.path).toBe('/' + (position + 1) + '/n');
      });
      expect(
        inserted.root.children![1].__childrenByName__?.['tags']?.children?.[0]
          ?.path,
      ).toBe('/1/tags/0');
    });

    it('NODE-051 inserts at the last occupied position, shifting only the final item', () => {
      const { inserted, whole, observe } = compareArrayInsert(
        STRINGS,
        ['a', 'b', 'c'],
        2,
        'x',
      );
      expect(observe(inserted)).toEqual(observe(whole));
      expectInsertIdentity(inserted, 2);
    });
  });

  describe('insert at the length is push', () => {
    it('G8 takes the append path at N and matches the declined general path', () => {
      compareArrayAppend(
        STRINGS,
        ['a', 'b'],
        [
          { apply: (root) => dispatchInsert(root, 2, 'x'), append: true },
          { apply: (root) => dispatchInsert(root, 3, undefined), append: true },
          { apply: (root) => dispatchInsert(root, 0, 'y'), append: false },
        ],
      );
      compareArrayAppend(
        OBJECTS,
        [],
        [
          {
            apply: (root) => dispatchInsert(root, 0, { n: 'x' }),
            append: true,
          },
        ],
      );
    });

    it('returns, delivers, keys and snapshots exactly like push', () => {
      for (const [schema, input, value] of [
        [STRINGS, ['a', 'b'], 'x'],
        [STRINGS, [], undefined],
        [OBJECTS, [{ n: 'a' }], { n: 'x' }],
      ] as const) {
        const pushed = runArrayWrite(schema, input, (root) =>
          dispatchPush(root, value),
        );
        const inserted = runArrayWrite(schema, input, (root) =>
          dispatchInsert(root, input.length, value),
        );
        expect(inserted.result).toBe(pushed.result);
        expect(itemsOf(inserted).map(({ key, path }) => [key, path])).toEqual(
          itemsOf(pushed).map(({ key, path }) => [key, path]),
        );
        expect(inserted.root.__value__).toEqual(pushed.root.__value__);
        expect(inserted.root.__outputValue__).toEqual(
          pushed.root.__outputValue__,
        );
        expect(readFieldNodeDefaultValue(inserted.root)).toEqual(
          readFieldNodeDefaultValue(pushed.root),
        );
        expect(inserted.deliveredPaths).toEqual(pushed.deliveredPaths);
        expect(inserted.changes).toBe(pushed.changes);
        expect(inserted.root.__revisionLedger__).toEqual(
          pushed.root.__revisionLedger__,
        );
      }
    });
  });

  describe('boundaries', () => {
    it('35C-06 leaves the array untouched for a negative, larger, fractional or NaN index and returns the length', () => {
      for (const index of [-1, 4, 1.5, Number.NaN]) {
        const run = runArrayWrite(STRINGS, ['a', 'b', 'c'], (root) => {
          const value = root.__value__;
          const result = dispatchInsert(root, index, 'x');
          expect(root.__value__).toBe(value);
          return result;
        });
        expect(run.result).toBe(3);
        expect(run.deliveredPaths).toEqual([]);
        expect(run.changes).toBe(0);
        expect(readFieldNodeDefaultValue(run.root)).toBe(run.snapshot);
        expect(run.root.children).toEqual(run.before);
        expect(run.root.runtime.errorReporter?.report).not.toHaveBeenCalled();
      }
    });

    it('47C-02 turns a non-array host into [x] at index 0 like push and ignores index 1', () => {
      for (const host of [5, null, { a: 1 }]) {
        const ignored = runArrayWrite(STRINGS, host, (root) =>
          dispatchInsert(root, 1, 'x'),
        );
        expect(ignored.result).toBe(0);
        expect(ignored.root.source).toEqual(host);
        expect(ignored.deliveredPaths).toEqual([]);
        expect(ignored.changes).toBe(0);
        const inserted = runArrayWrite(STRINGS, host, (root) =>
          dispatchInsert(root, 0, 'x'),
        );
        const pushed = runArrayWrite(STRINGS, host, (root) =>
          dispatchPush(root, 'x'),
        );
        expect(inserted.result).toBe(1);
        expect(inserted.root.__value__).toEqual(['x']);
        expect(inserted.root.source).toEqual(['x']);
        expect(inserted.root.runtime.misfitPaths.size).toBe(0);
        expect(inserted.root.__outputValue__).toEqual(
          pushed.root.__outputValue__,
        );
        expect(inserted.deliveredPaths).toEqual(pushed.deliveredPaths);
        expect(readFieldNodeDefaultValue(inserted.root)).toEqual(
          readFieldNodeDefaultValue(pushed.root),
        );
      }
    });

    it('NODE-005 splices a terminal array copy and keeps the caller array', () => {
      const terminal: BlueprintSchema = {
        type: 'array',
        options: { terminal: true },
      };
      const input = ['a', 'b'];
      const run = runArrayWrite(terminal, input, (root) =>
        dispatchInsert(root, 1, 'x'),
      );
      expect(run.result).toBe(3);
      expect(run.root.source).toEqual(['a', 'x', 'b']);
      expect(input).toEqual(['a', 'b']);
      const whole = runArrayWrite(terminal, input, (root) =>
        dispatchSetValue(root, ['a', 'x', 'b'], WriteOption.Overwrite),
      );
      expect(run.root.__outputValue__).toEqual(whole.root.__outputValue__);
      expect(run.deliveredPaths).toEqual(whole.deliveredPaths);
      for (const index of [-1, 3, 0.5])
        expect(
          runArrayWrite(terminal, input, (root) =>
            dispatchInsert(root, index, 'x'),
          ).result,
        ).toBe(2);
      const tail = runArrayWrite(terminal, input, (root) =>
        dispatchInsert(root, 2, 'x'),
      );
      const pushed = runArrayWrite(terminal, input, (root) =>
        dispatchPush(root, 'x'),
      );
      expect(tail.root.source).toEqual(pushed.root.source);
      expect(tail.result).toBe(pushed.result);
      const wrongKind = runArrayWrite(terminal, 7, (root) => [
        dispatchInsert(root, 1, 'x'),
        dispatchInsert(root, 0, 'x'),
      ]);
      expect(wrongKind.result).toEqual([0, 1]);
      expect(wrongKind.root.source).toEqual(['x']);
    });
    it('NODE-044 ignores a detached host insert', () => {
      const { root } = createTestTree({
        type: 'object',
        properties: {
          show: { type: 'boolean' },
          list: {
            type: 'array',
            controls: { active: '../show' },
            items: { type: 'string' },
          },
        },
      });
      writeFieldNode(
        root,
        { show: true, list: ['a', 'b'] },
        FieldNodeWriteKind.CallerReplace,
        WriteOption.Overwrite,
      );
      const former = root.__childrenByName__!.list;
      writeFieldNode(
        root.__childrenByName__!.show,
        false,
        FieldNodeWriteKind.CallerReplace,
        WriteOption.Overwrite,
      );
      expect(former.isDetached).toBe(true);
      expect(
        arrangeFieldNodeItems(former, { kind: 'insert', index: 1, value: 'x' }),
      ).toBe(2);
      expect(
        arrangeFieldNodeItems(former, { kind: 'insert', index: 9, value: 'y' }),
      ).toBe(2);
      expect(readRetainedSlotSource(root, '/list', 'array')).toEqual([
        'a',
        'b',
      ]);
      writeFieldNode(
        root.__childrenByName__!.show,
        true,
        FieldNodeWriteKind.CallerReplace,
        WriteOption.Overwrite,
      );
      expect(root.__childrenByName__!.list.__value__).toEqual(['a', 'b']);
    });
  });

  describe('load snapshot', () => {
    it('WRITE-085 WRITE-099 puts the creation value at i, shifts defaults and leaves the earlier snapshot alone', () => {
      const run = runArrayWrite(STRINGS, ['a', 'b', 'c'], (root) =>
        dispatchInsert(root, 1, 'x'),
      );
      expect(run.snapshot).toEqual(['a', 'b', 'c']);
      expect(readFieldNodeDefaultValue(run.root)).toEqual(['a', 'b', 'c']);
      const items = run.root.children!;
      expect(items.map((item) => readFieldNodeDefaultValue(item))).toEqual([
        'a',
        'x',
        'b',
        'c',
      ]);
      dispatchSetValue(items[1], 'edited', WriteOption.Overwrite);
      dispatchResetSubtree(items[1], WriteOption.Overwrite);
      expect(items[1].__value__).toBe('x');
      expect(run.root.__value__).toEqual(['a', 'x', 'b', 'c']);
    });

    it('WRITE-088 WRITE-099 fills an omitted value from the item default and snapshots undefined', () => {
      const run = runArrayWrite(
        { type: 'array', items: { type: 'string', default: 'd' } },
        ['a', 'b'],
        (root) => dispatchInsert(root, 1),
      );
      expect(run.result).toBe(3);
      expect(run.root.__value__).toEqual(['a', 'd', 'b']);
      expect(readFieldNodeDefaultValue(run.root)).toEqual(['a', 'b']);
      expect(readFieldNodeDefaultValue(run.root.children![1])).toBeUndefined();
      expect(run.snapshot).toEqual(['a', 'b']);
    });
  });

  describe('gates', () => {
    it('BLUEPRINT-007 18C-13 re-evaluates absolute and relative position readers in the shifted tail', () => {
      const schema: BlueprintSchema = {
        type: 'object',
        properties: {
          arr: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                x: { type: 'string' },
                absolute: {
                  type: 'string',
                  controls: { visible: '/arr/0/x === "on"' },
                },
                relative: {
                  type: 'string',
                  controls: { visible: '../../0/x === "on"' },
                },
              },
            },
          },
        },
      };
      const input = {
        arr: [
          { x: 'off', absolute: 'a', relative: 'a' },
          { x: 'off', absolute: 'b', relative: 'b' },
        ],
      };
      const created = { x: 'on', absolute: 'n', relative: 'n' };
      const visibility = (root: { find: (path: string) => unknown }) =>
        [0, 1, 2].flatMap((position) =>
          ['absolute', 'relative'].map((field) => {
            const node = root.find(`/arr/${position}/${field}`);
            return isTestFieldNode(node) ? node.isVisible : undefined;
          }),
        );
      const inserted = makeFieldNodeTree(schema).root;
      inserted.setValue(input);
      const array = inserted.find('/arr');
      if (!isTestFieldNode(array)) throw new Error('Expected the array node');
      const record: TestFieldNode = array;
      const tail = record.children![1];
      expect(visibility(inserted)).toEqual([
        false,
        false,
        false,
        false,
        undefined,
        undefined,
      ]);
      expect(dispatchInsert(record, 0, created)).toBe(3);
      expect(record.children![2]).toBe(tail);
      const whole = makeFieldNodeTree(schema).root;
      whole.setValue(input);
      whole.setValue({ arr: [created, ...input.arr] });
      expect(visibility(inserted)).toEqual([
        true,
        true,
        true,
        true,
        true,
        true,
      ]);
      expect(visibility(inserted)).toEqual(visibility(whole));
      expect(inserted.value).toEqual(whole.value);
    });
  });
});
