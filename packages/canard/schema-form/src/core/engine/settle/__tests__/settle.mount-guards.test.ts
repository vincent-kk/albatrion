import { afterEach, describe, expect, it, vi } from 'vitest';

import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';

import { createTestTree } from '../../__tests__/fixtures/createTestTree';
import type { BlueprintSchema } from '../../blueprint';
import { ValidationMode } from '../../types/state';
import { WriteOption } from '../../types/value';
import type { Validator } from '../../validation';
import { dispatchMount, dispatchValidate } from '../../write';
import { settleFieldNodeMount } from '../entries';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

/** Fixed membership with scalar defaults and both constraint branches. */
const SCHEMA: BlueprintSchema = {
  type: 'object',
  properties: {
    kind: { type: 'string', default: 'a' },
    value: { type: 'string', default: 'x' },
  },
  if: { properties: { kind: { const: 'a' } } },
  then: { properties: { value: { minLength: 2 } } },
  else: { properties: { value: { maxLength: 3 } } },
};

/**
 * Wrap a validator so that every guard evaluation is logged with a copy of its input.
 * @param delegate - Validator that decides
 * @param calls - Log receiving each guard call
 * @returns The logging validator
 */
const loggingValidator = (
  delegate: Validator,
  calls: unknown[],
): Validator => ({
  compile: (copy) => delegate.compile(copy),
  compileGuard: (copy, pointer) => {
    const guard = delegate.compileGuard(copy, pointer);
    return (value) => {
      calls.push({ pointer, value: structuredClone(value) });
      return guard(value);
    };
  },
});

describe('conditional guards at mount', () => {
  it.each([
    [0, true],
    [0, false],
    [1, true],
    [1, false],
  ] as const)(
    'T7 missing validator mode=%s consumer=%s closes both branches',
    (mode, consumer) => {
      const { root } = createTestTree(SCHEMA, createTestValidator());
      root.runtime.validator = undefined;
      root.runtime.validationMode = mode;
      root.runtime.errorReporter = {
        hasConsumer: () => consumer,
        report: () => undefined,
      };
      try {
        dispatchMount(root, undefined, WriteOption.Overwrite, {
          deferValidation: true,
        });
      } catch {
        // A consumer that catches the mount error continues with the committed tree.
      }
      expect(
        root.__childrenByName__!.value.__schema__.schema,
      ).not.toHaveProperty('minLength');
      expect(
        root.__childrenByName__!.value.__schema__.schema,
      ).not.toHaveProperty('maxLength');
    },
  );

  it.each(['compile', 'evaluate', 'promise', 'nonboolean'])(
    'T7 preserves %s failure with one commit and no retry',
    (mode) => {
      const promised = createTestValidator('promise');
      const validator: Validator = {
        compile: () => () => null,
        compileGuard: (root, pointer) => {
          if (mode === 'compile') throw new Error('compile failure');
          if (mode === 'promise') return promised.compileGuard(root, pointer);
          return () => {
            if (mode === 'evaluate') throw new Error('evaluate failure');
            // A plugin returning no boolean: `Reflect.get` yields undefined without a type assertion.
            return Reflect.get({}, 'absent');
          };
        },
      };
      const { root } = createTestTree(SCHEMA, validator);
      root.runtime.validationMode = 0;
      root.runtime.errorReporter = {
        hasConsumer: () => true,
        report: () => undefined,
      };
      try {
        dispatchMount(root, undefined, WriteOption.Overwrite, {
          deferValidation: true,
        });
      } catch {
        // The guard failure is reported after the committed tree.
      }
      expect(root.runtime.commitNumber).toBe(1);
    },
  );

  it.each([
    WriteOption.Overwrite,
    WriteOption.DisableAutomaticWrites,
    WriteOption.EnableAutomaticWrites,
  ])(
    'T6 evaluates the initial and default guard inputs with option %s',
    (option) => {
      const calls: unknown[] = [];
      const { root } = createTestTree(
        SCHEMA,
        loggingValidator(createTestValidator(), calls),
      );
      root.runtime.validationMode = 0;
      root.runtime.disableAutomaticWrites =
        option === WriteOption.EnableAutomaticWrites;
      settleFieldNodeMount(root, undefined, option);
      expect(calls.length).toBeGreaterThan(0);
    },
  );

  it.each(['development', 'production'])(
    'T6 preserves a pre-default failure and later success in %s',
    (environment) => {
      vi.stubEnv('NODE_ENV', environment);
      const calls: unknown[] = [];
      const validator = loggingValidator(
        {
          compile: () => () => null,
          compileGuard: () => (value: unknown) => {
            if (!value || typeof value !== 'object' || !('kind' in value))
              throw new Error('kind absent');
            return true;
          },
        },
        calls,
      );
      const { root } = createTestTree(SCHEMA, validator);
      root.runtime.validationMode = 0;
      root.runtime.errorReporter = {
        hasConsumer: () => true,
        report: () => undefined,
      };
      try {
        dispatchMount(root, undefined, WriteOption.Overwrite, {
          deferValidation: true,
        });
      } catch {
        // The failure is reported after the committed tree.
      }
      expect(root.runtime.commitNumber).toBe(1);
      expect(root.runtime.diagnostics.status).toBe(
        environment === 'development' ? 'stable' : 'degraded',
      );
      expect(
        calls.some((call) => JSON.stringify(call).includes('"kind":"a"')),
      ).toBe(true);
    },
  );

  it('T4 crossing baseline and selected constraints remain runtime validation outcomes', async () => {
    const fixture: BlueprintSchema = {
      ...SCHEMA,
      properties: {
        kind: { type: 'string', default: 'a' },
        value: { type: 'string', default: 'xx', maxLength: 1 },
      },
    };
    const { root } = createTestTree(fixture, createTestValidator());
    root.runtime.validationMode = ValidationMode.OnRequest;
    let error: unknown;
    try {
      settleFieldNodeMount(root, undefined, WriteOption.Overwrite);
    } catch (caught) {
      error = caught;
    }
    expect(error).toBeUndefined();
    expect(root.__childrenByName__!.value.__schema__.schema).toMatchObject({
      minLength: 2,
      maxLength: 1,
    });
    const issues = await dispatchValidate(root);
    expect(issues.some((issue) => issue.keyword === 'maxLength')).toBe(true);
  });
});
