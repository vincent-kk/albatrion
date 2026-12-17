import { afterEach, describe, expect, it, vi } from 'vitest';

import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';

import type { PlainNode } from '../../../__tests__/fixtures/createPlainNode';
import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { ajvConditionProvider } from '../../../__tests__/step-reference/ajvConditionProvider';
import type { BlueprintSchema } from '../../../structures/blueprint';
import { ValidationMode } from '../../../foundations/types/state';
import { WriteOption } from '../../../foundations/types/value';
import type { Validator } from '../../validate';
import { dispatchMount, dispatchValidate } from '../../dispatch';
import { pinPresentReadings } from './fixtures/pinPresentReadings';
import { runOnStepReference } from './fixtures/runOnStepReference';

afterEach(() => vi.restoreAllMocks());

/** Independent root and nested guards share fixed membership, not guard verdicts. */
const SCHEMA = {
  type: 'object',
  properties: {
    kind: { type: 'string', default: 'a' },
    value: { type: 'string', default: 'xx' },
  },
  if: { required: ['kind'], properties: { kind: { const: 'a' } } },
  then: { properties: { value: { minLength: 2 } } },
  else: { properties: { value: { maxLength: 3 } } },
} satisfies BlueprintSchema;

/** One evaluation of a compiled guard: the guard's schema pointer and a copy of the value it read. */
interface GuardCall {
  /** Pointer of the guard schema in the authored root */
  pointer: string;
  /** Value the guard evaluated */
  value: unknown;
}

/**
 * Mount a conditional form through the public dispatcher in one commit, recording every guard evaluation.
 * @param schema - Authored schema
 * @param mode - Validation mode of the runtime
 * @returns The mounted root and the guard evaluations in order
 */
const mount = (
  schema: BlueprintSchema,
  mode: ValidationMode = ValidationMode.None,
): { root: PlainNode; calls: GuardCall[] } => {
  const delegate = createTestValidator();
  const calls: GuardCall[] = [];
  const validator: Validator = {
    compile: delegate.compile,
    compileGuard: (root, pointer) => {
      const guard = delegate.compileGuard(root, pointer);
      return (value) => {
        calls.push({ pointer, value: structuredClone(value) });
        return guard(value);
      };
    },
  };
  const { root } = createTestTree(schema, validator);
  root.runtime.validationMode = mode;
  dispatchMount(root, undefined, WriteOption.Overwrite, {
    deferValidation: true,
  });
  expect(root.runtime.commitNumber).toBe(1);
  return { root, calls };
};

/** The reference's condition provider for `if` schemas. */
const switches = () => ({ conditionProvider: ajvConditionProvider() });

describe('conditional guards evaluated at the first mount', () => {
  it.each([ValidationMode.None, ValidationMode.OnRequest])(
    'T4 valid validator keeps guard execution and requested validation in mode %s',
    async (mode) => {
      const { root, calls } = runOnStepReference(
        SCHEMA,
        () => mount(SCHEMA, mode),
        { switches: switches() },
      );
      expect(calls.length).toBeGreaterThan(0);
      pinPresentReadings({
        issues: await dispatchValidate(root),
        outputValue: root.__outputValue__,
      });
    },
  );

  it.each([false, true])(
    'T6/T8 parent edges preserve nested default verdict changes (negated=%s)',
    (negated) => {
      const condition = SCHEMA.if;
      const local = { ...SCHEMA, if: negated ? { not: condition } : condition };
      const fixture: BlueprintSchema = {
        ...local,
        properties: { ...SCHEMA.properties, group: local },
      };
      const { root, calls } = runOnStepReference(
        fixture,
        () => mount(fixture),
        { switches: switches() },
      );
      for (const pointer of ['/if', '/properties/group/if']) {
        const inputs = calls.filter((call) => call.pointer === pointer);
        expect(
          inputs.some(({ value }) => !JSON.stringify(value).includes('"kind"')),
        ).toBe(true);
        expect(
          inputs.some(({ value }) =>
            JSON.stringify(value).includes('"kind":"a"'),
          ),
        ).toBe(true);
      }
      for (const host of [root, root.__childrenByName__!.group])
        expect(host.__childrenByName__!.value.__schema__.schema).toMatchObject(
          negated ? { maxLength: 3 } : { minLength: 2 },
        );
    },
  );

  it.each([
    ['array', { type: 'array', items: { type: 'string' } }],
    ['oneOf', { type: 'string', oneOf: [{ minLength: 1 }] }],
    ['anyOf', { type: 'string', anyOf: [{ minLength: 1 }] }],
  ] as const)(
    'T8 unaffected sibling %s forces whole-tree fallback',
    (_name, child) => {
      const fixture: BlueprintSchema = {
        ...SCHEMA,
        properties: {
          ...SCHEMA.properties,
          unaffected: { type: 'object', properties: { child } },
        },
      };
      runOnStepReference(fixture, () => mount(fixture), {
        switches: switches(),
      });
    },
  );

  it('T4 crossing baseline and selected constraints remain runtime validation outcomes', async () => {
    const fixture: BlueprintSchema = {
      ...SCHEMA,
      properties: {
        ...SCHEMA.properties,
        value: { type: 'string', default: 'xx', maxLength: 1 },
      },
    };
    const { root } = runOnStepReference(
      fixture,
      () => mount(fixture, ValidationMode.OnRequest),
      { switches: switches() },
    );
    expect(root.__childrenByName__!.value.__schema__.schema).toMatchObject({
      minLength: 2,
      maxLength: 1,
    });
    const issues = await dispatchValidate(root);
    expect(issues.some((issue) => issue.keyword === 'maxLength')).toBe(true);
    pinPresentReadings({ issues });
  });

  it('T4 opaque reference guard retains whole-host reads and ordinary inputs', () => {
    const fixture: BlueprintSchema = {
      ...SCHEMA,
      definitions: { condition: SCHEMA.if },
      if: { $ref: '#/definitions/condition' },
    };
    // The reference's condition provider compiles a guard without its root, so it cannot resolve this `$ref`.
    const { root, calls } = mount(fixture);
    expect(calls.length).toBeGreaterThan(0);
    expect(root.__childrenByName__!.value.__schema__.schema).toMatchObject({
      minLength: 2,
    });
  });
});
