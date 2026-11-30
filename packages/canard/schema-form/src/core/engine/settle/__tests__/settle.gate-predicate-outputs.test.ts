import { afterEach, describe, expect, it, vi } from 'vitest';

import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';

import type { PlainNode } from '../../__tests__/fixtures/createPlainNode';
import { createTestTree } from '../../__tests__/fixtures/createTestTree';
import { ajvConditionProvider } from '../../__tests__/step-reference/ajvConditionProvider';
import type { BlueprintSchema } from '../../blueprint';
import { FieldNodeWriteKind, WriteOption } from '../../types/value';
import { engineModes } from '../../__tests__/fixtures/engineModes';
import type { Validator } from '../../validation';
import { settleFieldNodeMount } from '../entries';
import { createGatePredicateSchema } from './fixtures/createGatePredicateSchema';
import { runOnStepReference } from './fixtures/runOnStepReference';
import { writeSettlementFixture } from './fixtures/writeSettlementFixture';

/** Modes are test-owned; restore before another tree is analyzed. */
const modes = {
  wheel: engineModes.gateWheel,
  selection: engineModes.gateSelection,
};
afterEach(() => {
  vi.restoreAllMocks();
  engineModes.setMode('gateWheel', modes.wheel);
  engineModes.setMode('gateSelection', modes.selection);
});

/**
 * Wrap the test validator so that every guard evaluation is recorded.
 * @param calls - Receives each guard input in order
 * @returns A validator delegating to `createTestValidator`
 */
const recordingValidator = (calls: unknown[]): Validator => {
  const validator = createTestValidator();
  const compile = validator.compileGuard;
  validator.compileGuard = (schema, pointer) => {
    const guard = compile(schema, pointer);
    return (input) => {
      calls.push(input);
      return guard(input);
    };
  };
  return validator;
};

/**
 * Mount a form through the settlement entry and write values to root children as input.
 * @param schema - Authored schema
 * @param validator - Validator of the tree
 * @param writes - Child names and values written in order
 * @returns The root after the writes
 */
const mountAndWrite = (
  schema: BlueprintSchema,
  validator: Validator,
  writes: readonly [string, unknown][],
): PlainNode => {
  const { root } = createTestTree(schema, validator);
  settleFieldNodeMount(root, undefined, WriteOption.Overwrite);
  for (const [name, value] of writes)
    writeSettlementFixture(
      root.__childrenByName__![name],
      value,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
  return root;
};

describe('unified gate predicates', () => {
  it.each(['active', 'if', 'discriminator'] as const)(
    '%s selects the same 80-branch shape in one stable-input wheel',
    (kind) => {
      engineModes.setMode('gateWheel', 'skip');
      engineModes.setMode('gateSelection', 'table');
      const schema = createGatePredicateSchema(kind);
      const root = runOnStepReference(
        schema,
        () =>
          mountAndWrite(schema, recordingValidator([]), [
            ['kind', 'tag_79'],
            ['kind', 'tag_0'],
          ]),
        { switches: { conditionProvider: ajvConditionProvider() } },
      );
      expect(root.__outputValue__).toEqual({
        kind: 'tag_0',
        payload_0_a: 'A',
        payload_0_b: 1,
        payload_0_c: true,
      });
    },
  );

  it('runs the discriminator tag table against per-gate shadow evaluation', () => {
    engineModes.setMode('gateSelection', 'verify');
    engineModes.setMode('gateWheel', 'shadow');
    const schema = createGatePredicateSchema('discriminator', 3);
    const root = runOnStepReference(schema, () =>
      mountAndWrite(schema, createTestValidator(), [['kind', 'tag_2']]),
    );
    expect(root.__outputValue__).toEqual({
      kind: 'tag_2',
      payload_2_a: 'A',
      payload_2_b: 1,
      payload_2_c: true,
    });
  });

  it('keeps whole-host guards sensitive to an earlier entry in the same wheel', () => {
    const calls: unknown[] = [];
    // The reference's condition provider compiles a guard without its root, so it cannot resolve this `$ref`.
    const root = mountAndWrite(
      {
        type: 'object',
        $defs: { needsA: { required: ['a'] } },
        properties: { enabled: { type: 'boolean', default: false } },
        allOf: [
          {
            controls: { active: './enabled' },
            properties: { a: { type: 'string', default: 'A' } },
          },
          {
            if: { $ref: '#/$defs/needsA' },
            then: { properties: { b: { type: 'string', default: 'B' } } },
          },
        ],
      },
      recordingValidator(calls),
      [['enabled', true]],
    );
    expect(calls).toContainEqual({ enabled: true, a: 'A' });
    expect(root.__outputValue__).toEqual({ enabled: true, a: 'A', b: 'B' });
  });
});
