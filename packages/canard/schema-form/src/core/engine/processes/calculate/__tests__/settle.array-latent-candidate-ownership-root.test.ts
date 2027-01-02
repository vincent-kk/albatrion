import { describe, expect, it } from 'vitest';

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
import {
  readFieldNodeDefaultValue,
  readFieldNodeInactiveValues,
} from '../processes/reflect';
import { getDispatchNode } from './fixtures/getDispatchNode';
import { hasRetainedSlotOwnSource } from './fixtures/readRetainedSlotSource';
import { readRetainedSlotSource } from './fixtures/readRetainedSlotSource';

describe('moving tuple slot-root candidate sources', () => {
  it.each([
    [
      'depth 0 insert keeps the source instead of the entering string default at the number position',
      'retained',
      'insert',
      'string',
    ],
    [
      'depth 0 insert supplies the entering number default to the string position',
      'retained',
      'insert',
      'number',
    ],
    [
      'depth 0 remove keeps the source instead of the entering string default at the number position',
      'retained',
      'remove',
      'string',
    ],
    [
      'depth 0 remove supplies the entering number default to the string position',
      'retained',
      'remove',
      'number',
    ],
    [
      '[control] depth 0 insert string live without number source keeps composed input',
      'absent',
      'insert',
      'string',
    ],
    [
      '[control] depth 0 insert number live without string source keeps composed input',
      'absent',
      'insert',
      'number',
    ],
    [
      '[control] depth 0 remove string live without number source keeps composed input',
      'absent',
      'remove',
      'string',
    ],
    [
      '[control] depth 0 remove number live without string source keeps composed input',
      'absent',
      'remove',
      'number',
    ],
    [
      '[control] single-candidate depth 0 insert string live keeps composed input',
      'single',
      'insert',
      'string',
    ],
    [
      '[control] single-candidate depth 0 insert number live keeps composed input',
      'single',
      'insert',
      'number',
    ],
    [
      '[control] single-candidate depth 0 remove string live keeps composed input',
      'single',
      'remove',
      'string',
    ],
    [
      '[control] single-candidate depth 0 remove number live keeps composed input',
      'single',
      'remove',
      'number',
    ],
  ] satisfies readonly [
    string,
    'retained' | 'absent' | 'single',
    'insert' | 'remove',
    'string' | 'number',
  ][])('%s', async (_name, mode, operation, live) => {
    const validationInputs: unknown[] = [];
    const validator: Validator = {
      compile: () => (value) => {
        validationInputs.push(value);
        return null;
      },
      compileGuard: () => () => true,
    };
    const { root } = createDispatchTree(
      slotRootSchema(operation, live, mode === 'single'),
      undefined,
      validator,
    );
    const liveValue = live === 'string' ? 'held' : 37;
    const other = live === 'string' ? 'number' : 'string';
    const stored = live === 'string' ? 37 : 'held';
    const sourceIndex = operation === 'insert' ? 0 : 1;
    const destination = operation === 'insert' ? 1 : 0;
    const initial = mode === 'retained' ? stored : liveValue;
    const initialInput = {
      a: mode !== 'retained',
      b: mode === 'retained',
      list: operation === 'insert' ? [initial] : [stored, initial],
    };
    dispatchMount(root, initialInput);
    if (mode === 'retained') {
      dispatchSetValue(getDispatchNode(root, 'b'), false);
      dispatchSetValue(getDispatchNode(root, 'a'), true);
    }
    const list = getDispatchNode(root, 'list');
    const original = getDispatchNode(list, '' + sourceIndex);
    // An address keeps a source it already holds, so the entering default does not replace it.
    const kept = mode === 'retained' && live === 'string' ? stored : liveValue;
    expect(original.source).toBe(kept);
    expect(original.__value__).toBe(live === 'string' ? String(kept) : kept);
    expect(hasRetainedSlotOwnSource(root, `/list/${sourceIndex}`, other)).toBe(
      false,
    );
    const events: FieldNodeDelivery[] = [];
    subscribeFieldNode(root, (event) => events.push(event));
    const movedPath = `/list/${destination}`;
    const inserted = live === 'string' ? 'new' : 99;
    if (operation === 'insert') dispatchInsert(list, 0, inserted);
    else dispatchRemove(list, 0);
    const moved = getDispatchNode(list, '' + destination);
    const unread = mode === 'retained' ? kept : undefined;
    const expectedValue = other === 'string' ? String(kept) : unread;
    const expected = {
      a: true,
      b: false,
      list:
        operation === 'insert' ? [inserted, expectedValue] : [expectedValue],
    };
    expect(original.isDetached).toBe(true);
    expect(moved).not.toBe(original);
    expect(moved.blueprintNode.kind).toBe(other);
    expect(moved.source).toBe(kept);
    expect(root.__value__).toEqual(expected);
    expect(root.__outputValue__).toEqual(expected);
    expect(
      events.at(-1)?.payload?.[FieldNodeEventType.UpdateValue],
    ).toMatchObject({
      current: { value: expected, outputValue: expected },
    });
    await dispatchValidate(root);
    expect(validationInputs.at(-1)).toEqual(expected);
    expect(readFieldNodeDefaultValue(root)).toEqual(initialInput);
    if (mode === 'single')
      expect(readFieldNodeInactiveValues(root).length).toBe(0);
    if (mode !== 'retained') return;

    expect(hasRetainedSlotOwnSource(root, movedPath, other)).toBe(false);

    expect(readRetainedSlotSource(root, movedPath, live)).toBeUndefined();

    if (operation === 'insert') dispatchRemove(list, 0);
    else dispatchInsert(list, 0, stored);
    const restored = getDispatchNode(list, '' + sourceIndex);
    expect(restored.source).toBe(kept);
    expect(
      readRetainedSlotSource(root, `/list/${sourceIndex}`, other),
    ).toBeUndefined();

    dispatchSetValue(getDispatchNode(root, 'a'), false);
    dispatchSetValue(getDispatchNode(root, 'b'), true);
    expect(getDispatchNode(list, '' + sourceIndex).source).toBe(37);
    if (live === 'number')
      expect(getDispatchNode(list, '' + sourceIndex).__value__).toBe('37');
    expect(
      readRetainedSlotSource(root, `/list/${sourceIndex}`, live),
    ).toBeUndefined();

    dispatchSetValue(getDispatchNode(root, 'b'), false);
    dispatchSetValue(getDispatchNode(root, 'a'), true);
    expect(getDispatchNode(list, '' + sourceIndex).source).toBe(kept);
    const current = live === 'string' ? String(kept) : kept;
    const returned = {
      a: true,
      b: false,
      list: operation === 'insert' ? [current] : [stored, current],
    };
    expect(root.__value__).toEqual(returned);
    expect(root.__outputValue__).toEqual(returned);
    expect(
      events.at(-1)?.payload?.[FieldNodeEventType.UpdateValue],
    ).toMatchObject({
      current: { value: returned, outputValue: returned },
    });
    await dispatchValidate(root);
    expect(validationInputs.at(-1)).toEqual(returned);
    expect(
      readRetainedSlotSource(root, `/list/${sourceIndex}`, other),
    ).toBeUndefined();
  });
});

/**
 * Declare a candidate slot next to a differently typed single-candidate destination.
 * @param operation - Which neighbor disappears or is inserted before the source
 * @param live - Kind whose default becomes the source slot's current live value
 * @param single - Whether both tuple positions have just one unconditional kind
 * @returns Root with independent candidate gates and a tuple requiring recreation
 */
const slotRootSchema = (
  operation: 'insert' | 'remove',
  live: 'string' | 'number',
  single: boolean,
): BlueprintSchema => {
  const current: BlueprintSchema = {
    type: live,
    default: live === 'string' ? 'held' : 37,
  };
  const other: BlueprintSchema = {
    type: live === 'string' ? 'number' : 'string',
  };
  const positions =
    operation === 'insert' ? [current, other] : [other, current];
  return {
    type: 'object',
    properties: {
      a: { type: 'boolean' },
      b: { type: 'boolean' },
      list: {
        type: 'array',
        ...(single
          ? { prefixItems: positions }
          : {
              allOf: [
                { controls: { active: '../a' }, prefixItems: positions },
                {
                  controls: { active: '../b' },
                  prefixItems:
                    operation === 'insert' ? [other] : [other, other],
                },
              ],
            }),
      },
    },
  };
};
