import { describe, expect, it } from 'vitest';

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

describe('candidate-owned latent descendant cleanup', () => {
  it.each([
    { slot: 'items', route: 'active-at-close' },
    { slot: 'items', route: 'absent-at-close' },
    { slot: 'items', route: 'direct' },
    { slot: 'prefixItems', route: 'active-at-close' },
    { slot: 'prefixItems', route: 'absent-at-close' },
    { slot: 'prefixItems', route: 'direct' },
    { slot: 'property', route: 'active-at-close' },
    { slot: 'property', route: 'absent-at-close' },
    { slot: 'property', route: 'direct' },
  ] satisfies readonly {
    slot: 'items' | 'prefixItems' | 'property';
    route: 'active-at-close' | 'absent-at-close' | 'direct';
  }[])(
    '$slot keeps object descendant sources after type replacement through $route',
    async ({ slot, route }) => {
      const validationInputs: unknown[] = [];
      const validator: Validator = {
        compile: () => (value) => {
          validationInputs.push(value);
          return null;
        },
        compileGuard: () => () => true,
      };
      const { root } = createDispatchTree(
        candidateSchema(slot),
        undefined,
        validator,
      );
      const initial = {
        open: true,
        a: true,
        b: false,
        ...candidateValue(slot),
      };
      dispatchMount(root, initial);
      const path = slot === 'property' ? '/box/v/x' : '/list/0/x';
      const events: FieldNodeDelivery[] = [];
      subscribeFieldNode(root, (event) => events.push(event));
      if (route === 'absent-at-close')
        dispatchSetValue(getDispatchNode(root, 'a'), false);
      if (route !== 'direct')
        dispatchSetValue(getDispatchNode(root, 'open'), false);
      if (route !== 'absent-at-close')
        dispatchSetValue(getDispatchNode(root, 'a'), false);
      expect(readRetainedSlotSource(root, path, 'number')).toBe(5);
      dispatchSetValue(getDispatchNode(root, 'b'), true);
      if (route !== 'direct')
        dispatchSetValue(getDispatchNode(root, 'open'), true);
      dispatchSetValue(getDispatchNode(root, 'b'), false);
      // A source a new type cannot read stays at its address until that type returns.
      expect(readRetainedSlotSource(root, path, 'number')).toBe(5);
      const absent = {
        open: true,
        a: false,
        b: false,
        ...(slot === 'property' ? {} : { list: [undefined] }),
      };
      expect(root.__value__).toEqual(absent);
      expect(root.__outputValue__).toEqual(absent);
      expect(
        events.at(-1)?.payload?.[FieldNodeEventType.UpdateValue],
      ).toMatchObject({
        current: { value: absent, outputValue: absent },
      });
      await dispatchValidate(root);
      expect(validationInputs.at(-1)).toEqual(absent);
      expect(readFieldNodeDefaultValue(root)).toEqual(initial);
      dispatchSetValue(getDispatchNode(root, 'a'), true);
      const candidate =
        slot === 'property'
          ? getDispatchNode(root, 'box', 'v')
          : getDispatchNode(root, 'list', '0');
      const returned = {
        ...absent,
        a: true,
        ...(slot === 'property'
          ? { box: { v: { x: 5 } } }
          : { list: [{ x: 5 }] }),
      };
      expect(getDispatchNode(candidate, 'x').source).toBe(5);
      expect(root.__value__).toEqual(returned);
      expect(root.__outputValue__).toEqual(returned);
      expect(
        events.at(-1)?.payload?.[FieldNodeEventType.UpdateValue],
      ).toMatchObject({
        current: { value: returned, outputValue: returned },
      });
      await dispatchValidate(root);
      expect(validationInputs.at(-1)).toEqual(returned);
      expect(readFieldNodeDefaultValue(root)).toEqual(initial);
    },
  );
});

/**
 * Declare object and array candidates under one gated enclosing host.
 * @param slot - Named property, repeated item or tuple binding to exercise
 * @returns Schema whose candidate gates can be changed independently
 */
const candidateSchema = (
  slot: 'items' | 'prefixItems' | 'property',
): BlueprintSchema => {
  const object: BlueprintSchema = {
    type: 'object',
    properties: { x: { type: 'number' } },
  };
  const array: BlueprintSchema = { type: 'array', items: { type: 'number' } };
  const host: BlueprintSchema = {
    type: slot === 'property' ? 'object' : 'array',
    controls: { active: '../open' },
    allOf: [
      {
        controls: { active: '../a' },
        ...(slot === 'property'
          ? { properties: { v: object } }
          : slot === 'items'
            ? { items: object }
            : { prefixItems: [object] }),
      },
      {
        controls: { active: '../b' },
        ...(slot === 'property'
          ? { properties: { v: array } }
          : slot === 'items'
            ? { items: array }
            : { prefixItems: [array] }),
      },
    ],
  };
  return {
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      a: { type: 'boolean' },
      b: { type: 'boolean' },
      [slot === 'property' ? 'box' : 'list']: host,
    },
  };
};

/**
 * Bind the object candidate's initial value at the selected slot.
 * @param slot - Candidate binding style
 * @returns Initial enclosing-host source
 */
const candidateValue = (slot: 'items' | 'prefixItems' | 'property') =>
  slot === 'property' ? { box: { v: { x: 5 } } } : { list: [{ x: 5 }] };
