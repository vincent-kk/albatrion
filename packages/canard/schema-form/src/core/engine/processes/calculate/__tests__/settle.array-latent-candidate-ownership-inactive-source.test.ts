import { expect, it } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../../structures/blueprint';
import { FieldNodeEventType } from '../../../structures/record';
import type { FieldNodeDelivery } from '../../../structures/record';
import {
  dispatchInsert,
  dispatchMount,
  dispatchRemove,
  dispatchSetValue,
  dispatchValidate,
  subscribeFieldNode,
} from '../../dispatch';
import type { Validator } from '../../validate';
import { getDispatchNode } from './fixtures/getDispatchNode';
import { hasRetainedSlotOwnSource } from './fixtures/readRetainedSlotSource';
import { readRetainedSlotSource } from './fixtures/readRetainedSlotSource';

/** Surviving inactive source and destination with one declared number kind. */
interface MoveCase {
  /** Structural operation that recreates the source at the other tuple position. */
  operation: 'insert' | 'remove';
  /** Whether an array separates the slot root from its candidate value. */
  depth: 'property' | 'array';
}

it.each<MoveCase>([
  { operation: 'insert', depth: 'property' },
  { operation: 'remove', depth: 'property' },
  { operation: 'insert', depth: 'array' },
  { operation: 'remove', depth: 'array' },
])(
  'C1 inactive source $operation carries the kept source through $depth',
  async ({ operation, depth }) => {
    const validationInputs: unknown[] = [];
    const validator: Validator = {
      compile: () => (value) => {
        validationInputs.push(value);
        return null;
      },
      compileGuard: () => () => true,
    };
    const source = sourceSlot(depth);
    const destination: BlueprintSchema = {
      type: 'object',
      properties:
        depth === 'property'
          ? { v: { type: 'number' } }
          : { values: { type: 'array', items: { type: 'number' } } },
    };
    const { root, runtime } = createDispatchTree(
      {
        type: 'object',
        properties: {
          show: { type: 'boolean' },
          kind: { type: 'string' },
          list: {
            type: 'array',
            prefixItems:
              operation === 'insert'
                ? [source, destination]
                : [destination, source],
          },
        },
      },
      undefined,
      validator,
    );
    const liveValue =
      depth === 'property' ? { v: 'live' } : { values: ['live'] };
    dispatchMount(root, {
      show: true,
      kind: 'string',
      list: operation === 'insert' ? [liveValue] : [{}, liveValue],
    });
    const from = operation === 'insert' ? 0 : 1;
    const to = operation === 'insert' ? 1 : 0;
    const names = depth === 'property' ? ['v'] : ['values', '0'];
    const sourcePath = `/list/${from}/${names.join('/')}`;
    const path = `/list/${to}/${names.join('/')}`;
    const list = getDispatchNode(root, 'list');
    dispatchSetValue(getDispatchNode(root, 'kind'), 'number');
    expect(getDispatchNode(list, '' + from, ...names).source).toBe('live');
    dispatchSetValue(getDispatchNode(root, 'kind'), 'string');
    expect(getDispatchNode(list, '' + from, ...names).source).toBe('live');
    dispatchSetValue(getDispatchNode(root, 'show'), false);
    expect(list.__childrenByName__?.['' + from]).toBeUndefined();
    // The hidden row keeps the source it was written with, whichever type its declaration has.
    expect(readRetainedSlotSource(root, sourcePath)).toBe('live');

    const events: FieldNodeDelivery[] = [];
    subscribeFieldNode(root, (event) => events.push(event));
    if (operation === 'insert') dispatchInsert(list, 0, {});
    else dispatchRemove(list, 0);
    // A place whose source cannot be read as its type has no value.
    const empty = depth === 'property' ? {} : { values: [undefined] };
    const expected = {
      show: false,
      kind: 'string',
      list: operation === 'insert' ? [undefined, empty] : [empty],
    };
    const moved = getDispatchNode(list, '' + to, ...names);
    expect(moved.blueprintNode.kind).toBe('number');
    expect(moved.source).toBe('live');
    expect(moved.__value__).toBeUndefined();
    expect(root.__value__).toEqual(expected);
    expect(root.__outputValue__).toEqual(expected);
    expect(
      events.at(-1)?.payload?.[FieldNodeEventType.UpdateValue],
    ).toMatchObject({ current: { value: expected, outputValue: expected } });
    await dispatchValidate(root);
    expect(validationInputs.at(-1)).toEqual(expected);
    expect([...runtime.misfitPaths]).toStrictEqual([path]);
    expect(readRetainedSlotSource(root, path, 'string')).toBeUndefined();

    expect(hasRetainedSlotOwnSource(root, sourcePath, 'number')).toBe(false);
    expect(hasRetainedSlotOwnSource(root, sourcePath, 'string')).toBe(false);
  },
);

/** Build a gated single root with two retained value kinds at the selected depth. */
function sourceSlot(depth: MoveCase['depth']): BlueprintSchema {
  return depth === 'property'
    ? {
        type: 'object',
        controls: { active: '../../show' },
        allOf: [
          {
            controls: { active: '../../kind === "string"' },
            properties: { v: { type: 'string' } },
          },
          {
            controls: { active: '../../kind === "number"' },
            properties: { v: { type: 'number', default: 37 } },
          },
        ],
      }
    : {
        type: 'object',
        controls: { active: '../../show' },
        properties: {
          values: {
            type: 'array',
            allOf: [
              {
                controls: { active: '../../../kind === "string"' },
                items: { type: 'string' },
              },
              {
                controls: { active: '../../../kind === "number"' },
                items: { type: 'number', default: 37 },
              },
            ],
          },
        },
      };
}
