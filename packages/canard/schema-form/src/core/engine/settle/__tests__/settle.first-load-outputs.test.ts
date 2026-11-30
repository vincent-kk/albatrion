import { describe, expect, it } from 'vitest';

import { createDispatchTree } from '../../__tests__/fixtures/createDispatchTree';
import { createTestTree } from '../../__tests__/fixtures/createTestTree';
import { ajvConditionProvider } from '../../__tests__/step-reference/ajvConditionProvider';
import type { BlueprintSchema } from '../../blueprint';
import { WriteOption } from '../../types/value';
import { dispatchMount, dispatchSetValue } from '../../write';
import { settleFieldNodeMount } from '../entries';
import { readFieldNodeIsDivergent } from '../publish/utils/readings/readFieldNodeIsDivergent';
import { getDispatchNode } from './fixtures/getDispatchNode';
import { runOnStepReference } from './fixtures/runOnStepReference';

const conditional = {
  switches: { conditionProvider: ajvConditionProvider() },
};

/**
 * The fixed-membership form of the first-load tests with scalar defaults and both constraint branches.
 * @param value - Default of `value`
 * @returns The authored schema
 */
const constrainedPair = (value: unknown): BlueprintSchema => ({
  type: 'object',
  properties: {
    kind: { type: 'string', default: 'a' },
    value: { type: 'string', default: value },
  },
  if: { properties: { kind: { const: 'a' } } },
  then: { properties: { value: { minLength: 2 } } },
  else: { properties: { value: { maxLength: 3 } } },
});

// The 500-field form is reduced to 3 fields and depth 5 (1,024 leaves) to depth 3; the readings do not depend on size.
describe('first loads publish their outputs, checked against the reference', () => {
  it.each([{}, []])(
    'T6 leaves container-valued scalar defaults on the ordinary path (%j)',
    (value) => {
      const schema = constrainedPair(value);
      runOnStepReference(
        schema,
        () => {
          const { root } = createTestTree(schema);
          settleFieldNodeMount(root, undefined, WriteOption.Overwrite);
        },
        conditional,
      );
    },
  );

  it('T12 explicit caller input selects the else branch on the ordinary commit', () => {
    const schema = constrainedPair('x');
    runOnStepReference(
      schema,
      () => {
        const { root } = createTestTree(schema);
        settleFieldNodeMount(
          root,
          { kind: 'b', value: 'explicit' },
          WriteOption.Overwrite,
        );
        expect(root.__outputValue__).toEqual({ kind: 'b', value: 'explicit' });
        expect(root.__childrenByName__!.value.__schema__.schema).toMatchObject(
          { maxLength: 3 },
        );
      },
      conditional,
    );
  });

  it.each([true, false])(
    'T3 builds the fields and kind once in authored order (missing validator=%s)',
    (missing) => {
      const properties = {
        field_0: { type: 'string' },
        field_1: { type: 'string' },
        field_2: { type: 'string' },
        kind: { type: 'string', default: 'a' },
      };
      const schema: BlueprintSchema = {
        type: 'object',
        properties,
        if: { properties: { kind: { const: 'a' } } },
        then: { properties: { field_0: { minLength: 2 } } },
      };
      const mount = () => {
        const { root } = createTestTree(schema);
        if (missing) root.runtime.validator = undefined;
        settleFieldNodeMount(root, undefined, WriteOption.Overwrite);
        expect(root.children).toHaveLength(4);
        expect(root.children?.map((child) => child.name)).toEqual(
          Object.keys(properties),
        );
      };
      // Without a validator the `if` guard has no condition provider, which the reference requires.
      if (missing) mount();
      else runOnStepReference(schema, mount, conditional);
    },
  );

  it.each([2, 3])(
    'fills default-free branches down to their leaf defaults at depth %i',
    (depth) => {
      const nested = (level: number): BlueprintSchema =>
        level === 0
          ? { type: 'string', default: 'filled' }
          : {
              type: 'object',
              properties: Object.fromEntries(
                Array.from({ length: 4 }, (_, index) => [
                  `f${index}`,
                  nested(level - 1),
                ]),
              ),
            };
      const schema = nested(depth);
      runOnStepReference(schema, () => {
        const { root } = createTestTree(schema);
        settleFieldNodeMount(root, undefined, WriteOption.Overwrite);
        let value = root.__outputValue__;
        for (let level = 0; level < depth; level++)
          value = Reflect.get(value as object, 'f0');
        expect(value).toBe('filled');
      });
    },
  );

  it('static-first load captures the final filled output as the baseline', () => {
    const schema: BlueprintSchema = {
      type: 'object',
      properties: { a: { type: 'string', default: 'd' } },
    };
    runOnStepReference(schema, () => {
      const { root } = createDispatchTree(schema);
      dispatchMount(root, undefined);
      const child = getDispatchNode(root, 'a');
      expect(readFieldNodeIsDivergent(child)).toBe(false);
      dispatchSetValue(child, 'x');
      expect(readFieldNodeIsDivergent(child)).toBe(true);
    });
  });

  it('assembles independent leaf defaults once while keeping authored order', () => {
    const schema: BlueprintSchema = {
      type: 'object',
      properties: {
        nested: {
          type: 'object',
          properties: {
            b: { type: 'number', default: 2 },
            a: { type: 'string', default: 'a' },
          },
        },
        last: { type: 'boolean', default: false },
      },
    };
    runOnStepReference(schema, () => {
      const { root } = createTestTree(schema);
      settleFieldNodeMount(root, undefined, WriteOption.Overwrite);
      expect(root.__value__).toEqual({ nested: { b: 2, a: 'a' }, last: false });
      expect(root.__value__).toBe(root.__outputValue__);
      expect(root.runtime.misfitRecords).toEqual([]);
    });
  });

  it('shares ungated declarations and fills the control default', () => {
    const schema: BlueprintSchema = {
      type: 'object',
      properties: {
        items: {
          type: 'array',
          items: { type: 'string', default: 'fallback' },
        },
        value: {
          type: 'string',
          controls: { default: 'control' },
          default: 'schema',
        },
      },
    };
    const { root } = createTestTree(schema);
    settleFieldNodeMount(root, { items: ['a', 'b'] }, WriteOption.Overwrite);
    expect(root.__value__).toEqual({ items: ['a', 'b'], value: 'control' });
  });

  it('loads two static number fields', () => {
    const schema: BlueprintSchema = {
      type: 'object',
      properties: { a: { type: 'number' }, b: { type: 'number' } },
    };
    runOnStepReference(schema, () => {
      const { root } = createTestTree(schema);
      settleFieldNodeMount(root, { a: 1, b: 2 }, WriteOption.Overwrite);
      expect(root.__value__).toEqual({ a: 1, b: 2 });
    });
  });
});
