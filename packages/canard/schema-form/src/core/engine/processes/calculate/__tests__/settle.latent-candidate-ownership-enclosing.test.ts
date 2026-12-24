import { expect, it } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../../structures/blueprint';
import { FieldNodeEventType } from '../../../structures/record';
import type { FieldNodeDelivery } from '../../../structures/record';
import {
  dispatchMount,
  dispatchSetValue,
  dispatchValidate,
  subscribeFieldNode,
} from '../../dispatch';
import type { Validator } from '../../validate';
import { readFieldNodeDefaultValue } from '../processes/reflect';
import { getDispatchNode } from './fixtures/getDispatchNode';
import { readRetainedSlotSource } from './fixtures/readRetainedSlotSource';

it('keeps the rows of a list while an object with a numeric name shows at its address', async () => {
  const a: BlueprintSchema = {
    type: 'object',
    allOf: [
      {
        controls: { active: '../inner' },
        properties: { '0': { type: 'array', items: { type: 'number' } } },
      },
      { controls: { active: false }, properties: { '0': { type: 'string' } } },
    ],
  };
  const b: BlueprintSchema = {
    type: 'array',
    allOf: [
      {
        controls: { active: true },
        items: { type: 'object', properties: { '0': { type: 'number' } } },
      },
      { controls: { active: false }, items: { type: 'string' } },
    ],
  };
  const inputs: unknown[] = [];
  const validator: Validator = {
    compile: () => (value) => {
      inputs.push(value);
      return null;
    },
    compileGuard: () => () => true,
  };
  const { root } = createDispatchTree(
    {
      type: 'object',
      properties: {
        a: { type: 'boolean' },
        b: { type: 'boolean' },
        inner: { type: 'boolean' },
      },
      allOf: [
        { controls: { active: './a' }, properties: { v: a } },
        { controls: { active: './b' }, properties: { v: b } },
      ],
    },
    undefined,
    validator,
  );
  const initial = { a: false, b: true, inner: true, v: [{ '0': 5 }] };
  dispatchMount(root, initial);
  const events: FieldNodeDelivery[] = [];
  subscribeFieldNode(root, (event) => events.push(event));
  dispatchSetValue(getDispatchNode(root, 'b'), false);
  expect(readRetainedSlotSource(root, '/v/0/0', 'number')).toBe(5);
  dispatchSetValue(getDispatchNode(root, 'a'), true);
  dispatchSetValue(getDispatchNode(root, 'inner'), false);
  expect(readRetainedSlotSource(root, '/v/0/0', 'number')).toBeUndefined();
  dispatchSetValue(getDispatchNode(root, 'a'), false);
  dispatchSetValue(getDispatchNode(root, 'b'), true);
  const expected = { a: false, b: true, inner: false, v: [{ '0': 5 }] };
  expect(getDispatchNode(root, 'v').__value__).toEqual([{ '0': 5 }]);
  expect(root.__value__).toEqual(expected);
  expect(root.__outputValue__).toEqual(expected);
  expect(
    events.at(-1)?.payload?.[FieldNodeEventType.UpdateValue],
  ).toMatchObject({
    current: { value: expected, outputValue: expected },
  });
  await dispatchValidate(root);
  expect(inputs.at(-1)).toEqual(expected);
  expect(readFieldNodeDefaultValue(root)).toEqual(initial);
});
