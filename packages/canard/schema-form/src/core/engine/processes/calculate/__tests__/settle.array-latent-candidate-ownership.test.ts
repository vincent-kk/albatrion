import { afterEach, describe, expect, it, vi } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../../structures/blueprint';
import {
  dispatchClear,
  dispatchInsert,
  dispatchMount,
  dispatchPop,
  dispatchPush,
  dispatchRemove,
  dispatchSetValue,
} from '../../dispatch';
import { readFieldNodeDefaultValue } from '../processes/reflect';
import { getDispatchNode } from './fixtures/getDispatchNode';
import { hasRetainedSlotOwnSource } from './fixtures/readRetainedSlotSource';
import { readRetainedSlotSource } from './fixtures/readRetainedSlotSource';

afterEach(() => vi.restoreAllMocks());

describe('tuple source-slot candidate ownership', () => {
  it.each([1, 2] as const)(
    'depth %s moves a field and the source it keeps through a type switch',
    (depth) => {
      const { root } = createDispatchTree(replayTupleSchema(depth));
      dispatchMount(root, {
        kind: 'string',
        list: [depth === 1 ? { v: 'live' } : { box: { v: 'live' } }],
      });
      const list = getDispatchNode(root, 'list');
      const names = depth === 1 ? ['v'] : ['box', 'v'];
      const instance = getDispatchNode(list, '0');
      dispatchSetValue(getDispatchNode(root, 'kind'), 'number');
      dispatchSetValue(getDispatchNode(instance, ...names), 37);
      expect(getDispatchNode(instance, ...names).source).toBe(37);
      dispatchSetValue(getDispatchNode(root, 'kind'), 'string');
      expect(
        readRetainedSlotSource(root, '/list/0/' + names.join('/'), 'number'),
      ).toBeUndefined();
      dispatchInsert(list, 0, {});
      const moved = getDispatchNode(list, '1');
      expect(instance.isDetached).toBe(true);
      expect(moved).not.toBe(instance);
      // An address keeps its source across a type change.
      expect(getDispatchNode(moved, ...names).source).toBe(37);
      const arrived = depth === 1 ? { v: 37 } : { box: { v: 37 } };
      expect(moved.__value__).toEqual(arrived);
      expect(moved.__outputValue__).toEqual(arrived);
    },
  );

  it.each([
    { kind: 'string', operation: 'insert' },
    { kind: 'number', operation: 'insert' },
    { kind: 'string', operation: 'remove' },
    { kind: 'number', operation: 'remove' },
  ] satisfies readonly {
    kind: 'string' | 'number';
    operation: 'insert' | 'remove';
  }[])(
    '$operation aligns a switched $kind position with its kept source',
    ({ kind, operation }) => {
      const { root } = createDispatchTree(tupleSchema());
      const value = kind === 'string' ? 'held' : 37;
      dispatchMount(root, { kind, list: [{ v: value }, { v: value }] });
      const list = getDispatchNode(root, 'list');
      const sourceIndex = operation === 'insert' ? 0 : 1;
      const destination = operation === 'insert' ? 1 : 0;
      const original = getDispatchNode(list, '' + sourceIndex);
      dispatchSetValue(
        getDispatchNode(root, 'kind'),
        kind === 'string' ? 'number' : 'string',
      );
      expect(
        readRetainedSlotSource(root, `/list/${destination}/v`, kind),
      ).toBeUndefined();

      if (operation === 'insert') dispatchInsert(list, 0, {});
      else dispatchRemove(list, 0);
      expect(original.isDetached).toBe(true);
      expect(getDispatchNode(list, '' + destination)).not.toBe(original);
      expect(
        readRetainedSlotSource(root, `/list/${destination}/v`, kind),
      ).toBeUndefined();

      if (operation === 'remove')
        expect(
          hasRetainedSlotOwnSource(root, `/list/${sourceIndex}/v`, kind),
        ).toBe(false);
      dispatchSetValue(getDispatchNode(root, 'kind'), kind);
      expect(getDispatchNode(list, '' + destination, 'v').source).toBe(value);
      expect(list.__value__).toEqual(
        operation === 'insert'
          ? [{}, { v: value }, { v: value }]
          : [{ v: value }],
      );
      expect(list.__outputValue__).toEqual(list.__value__);
      const originals =
        operation === 'insert'
          ? [{}, { v: value }, { v: value }]
          : [{ v: value }];
      for (const [index, originalValue] of originals.entries())
        expect(
          readFieldNodeDefaultValue(getDispatchNode(list, String(index))),
        ).toEqual(originalValue);
    },
  );

  it.each(['insert', 'remove'] as const)(
    '%s keeps a string source through number positions across fixed tuple templates',
    (operation) => {
      const { root } = createDispatchTree(tupleSchema(true));
      dispatchMount(root, {
        kind: 'string',
        list: [{ v: 'first' }, { v: 'second' }],
      });
      const list = getDispatchNode(root, 'list');
      dispatchSetValue(getDispatchNode(root, 'kind'), 'number');
      dispatchSetValue(getDispatchNode(root, 'kind'), 'none');
      const source = operation === 'insert' ? 0 : 1;
      const destination = operation === 'insert' ? 1 : 0;
      // A field seen through a type change keeps its source and takes no new default.
      const kept = operation === 'insert' ? 'first' : 'second';
      expect(readRetainedSlotSource(root, `/list/${source}/v`, 'string')).toBe(
        kept,
      );
      expect(readRetainedSlotSource(root, `/list/${source}/v`, 'number')).toBe(
        kept,
      );
      if (operation === 'insert') dispatchInsert(list, 0, {});
      else dispatchRemove(list, 0);
      expect(readRetainedSlotSource(root, `/list/${destination}/v`)).toBe(kept);

      dispatchSetValue(getDispatchNode(root, 'kind'), 'string');
      const stringField = getDispatchNode(list, '' + destination, 'v');
      expect(stringField.source).toBe(kept);
      expect(stringField.__value__).toBe(kept);
      dispatchSetValue(getDispatchNode(root, 'kind'), 'number');
      const numberField = getDispatchNode(list, '' + destination, 'v');
      expect(numberField).not.toBe(stringField);
      expect(numberField.source).toBe(kept);
      expect(numberField.__value__).toBeUndefined();
    },
  );

  it.each(['remove', 'pop', 'clear'] as const)(
    '%s removes membership and keeps its surviving sources',
    (operation) => {
      const { root } = createDispatchTree(tupleSchema());
      dispatchMount(root, { kind: 'string', list: [{ v: 'held' }, {}, {}] });
      const list = getDispatchNode(root, 'list');
      dispatchSetValue(getDispatchNode(root, 'kind'), 'number');
      for (const index of ['0', '1', '2'])
        dispatchSetValue(getDispatchNode(list, index, 'v'), 37);
      dispatchSetValue(getDispatchNode(root, 'kind'), 'none');
      expect(readRetainedSlotSource(root, '/list/0/v', 'string')).toBe(37);
      expect(readRetainedSlotSource(root, '/list/0/v', 'number')).toBe(37);
      if (operation === 'remove') dispatchRemove(list, 0);
      else if (operation === 'pop') dispatchPop(list);
      else dispatchClear(list);
      expect(list.__itemCount__).toBe(operation === 'clear' ? 0 : 2);
      expect(readRetainedSlotSource(root, '/list/2/v')).toBeUndefined();

      dispatchPush(list, {});
      dispatchSetValue(getDispatchNode(root, 'kind'), 'string');
      expect(list.__value__).toEqual(
        operation === 'clear' ? [{}] : [{ v: '37' }, { v: '37' }, {}],
      );
      dispatchSetValue(getDispatchNode(root, 'kind'), 'number');
      expect(list.__value__).toEqual(
        operation === 'clear' ? [{}] : [{ v: 37 }, { v: 37 }, {}],
      );
    },
  );
});

/**
 * Declare independently bound tuple objects with string and number property candidates.
 * @param numberDefault - Whether automatic entry supplies a second candidate source
 * @returns Three tuple positions whose differing blueprints require record recreation
 */
const tupleSchema = (numberDefault = false): BlueprintSchema => {
  const item: BlueprintSchema = {
    type: 'object',
    allOf: [
      {
        controls: { active: '../../kind === "string"' },
        properties: { v: { type: 'string' } },
      },
      {
        controls: { active: '../../kind === "number"' },
        properties: {
          v: { type: 'number', ...(numberDefault ? { default: 37 } : {}) },
        },
      },
    ],
  };
  return {
    type: 'object',
    properties: {
      kind: { type: 'string' },
      list: { type: 'array', prefixItems: [item, item, item] },
    },
  };
};

/**
 * Activate the other stored property candidate when a slot moves to position one.
 * @param depth - Number of property levels from the tuple item to the candidate
 * @returns Tuple whose recreated destination selects a different source kind
 */
const replayTupleSchema = (depth: 1 | 2): BlueprintSchema => {
  const path = depth === 1 ? '../../kind' : '../../../kind';
  const items = [false, true].map((reversed): BlueprintSchema => {
    const property: BlueprintSchema = {
      type: 'object',
      allOf: [
        {
          controls: {
            active: `${path} === "${reversed ? 'number' : 'string'}"`,
          },
          properties: { v: { type: 'string' } },
        },
        {
          controls: {
            active: `${path} === "${reversed ? 'string' : 'number'}"`,
          },
          properties: { v: { type: 'number' } },
        },
      ],
    };
    return depth === 1
      ? property
      : { type: 'object', properties: { box: property } };
  });
  return {
    type: 'object',
    properties: {
      kind: { type: 'string' },
      list: { type: 'array', prefixItems: items },
    },
  };
};
