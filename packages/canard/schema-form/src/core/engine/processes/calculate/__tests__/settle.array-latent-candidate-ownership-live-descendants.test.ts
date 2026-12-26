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
import { readRetainedSlotSource } from './fixtures/readRetainedSlotSource';

it.each([
  { operation: 'insert', depth: 1 },
  { operation: 'insert', depth: 2 },
  { operation: 'remove', depth: 1 },
  { operation: 'remove', depth: 2 },
] satisfies readonly { operation: 'insert' | 'remove'; depth: 1 | 2 }[])(
  'V3 $operation at depth $depth keeps the source of a moved occurrence after its previous node type is replaced',
  async ({ operation, depth }) => {
    const inputs: unknown[] = [];
    const validator: Validator = {
      compile: () => (value) => {
        inputs.push(value);
        return null;
      },
      compileGuard: () => () => true,
    };
    const { root } = createDispatchTree(
      descendantSchema(operation, depth),
      undefined,
      validator,
    );
    const value = depth === 1 ? { v: 'live' } : { box: { v: 'live' } };
    dispatchMount(root, {
      kind: 'string',
      list: operation === 'insert' ? [value, {}] : [{}, value],
    });
    const events: FieldNodeDelivery[] = [];
    subscribeFieldNode(root, (event) => events.push(event));
    const list = getDispatchNode(root, 'list');
    const source = operation === 'insert' ? 0 : 1;
    const destination = operation === 'insert' ? 1 : 0;
    const names = depth === 1 ? ['v'] : ['box', 'v'];
    dispatchSetValue(getDispatchNode(root, 'kind'), 'number');
    dispatchSetValue(getDispatchNode(list, '' + source, ...names), 37);
    expect(getDispatchNode(list, '' + source, ...names).source).toBe(37);
    dispatchSetValue(getDispatchNode(root, 'kind'), 'string');
    const original = getDispatchNode(list, '' + source, ...names);
    // An address keeps its source across a type change.
    expect(original.source).toBe(37);
    if (operation === 'insert')
      dispatchSetValue(getDispatchNode(list, '1', ...names), 37);
    const path = `/list/${destination}/` + names.join('/');
    if (operation === 'insert') dispatchInsert(list, 0, {});
    else dispatchRemove(list, 0);
    expect(getDispatchNode(list, '' + destination, ...names).source).toBe(37);
    expect(readRetainedSlotSource(root, path, 'string')).toBeUndefined();

    dispatchSetValue(getDispatchNode(root, 'kind'), 'number');
    expect(getDispatchNode(list, '' + destination, ...names).source).toBe(37);
    expect(getDispatchNode(list, '' + destination, ...names).__value__).toBe(
      '37',
    );
    const kept = depth === 1 ? { v: '37' } : { box: { v: '37' } };
    const supplied = depth === 1 ? { v: 37 } : { box: { v: 37 } };
    const expected = {
      kind: 'number',
      list: operation === 'insert' ? [{}, kept, supplied] : [kept],
    };
    expect(root.__value__).toEqual(expected);
    expect(root.__outputValue__).toEqual(expected);
    expect(
      events.at(-1)?.payload?.[FieldNodeEventType.UpdateValue],
    ).toMatchObject({
      current: { value: expected, outputValue: expected },
    });
    await dispatchValidate(root);
    expect(inputs.at(-1)).toEqual(expected);
    dispatchSetValue(getDispatchNode(root, 'kind'), 'string');
    expect(getDispatchNode(list, '' + destination, ...names).source).toBe(37);
  },
);

/**
 * Bind normal and reversed candidate gates at neighboring tuple positions.
 * @param operation - Direction in which the normal source moves
 * @param depth - Property levels between the item and the candidate
 * @returns Schema whose destination selects the other stored kind
 */
const descendantSchema = (
  operation: 'insert' | 'remove',
  depth: 1 | 2,
): BlueprintSchema => {
  const path = depth === 1 ? '../../kind' : '../../../kind';
  const items = [false, true].map((reversed): BlueprintSchema => {
    const object: BlueprintSchema = {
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
      ? object
      : { type: 'object', properties: { box: object } };
  });
  return {
    type: 'object',
    properties: {
      kind: { type: 'string' },
      list: {
        type: 'array',
        prefixItems: operation === 'insert' ? items : items.slice().reverse(),
      },
    },
  };
};
