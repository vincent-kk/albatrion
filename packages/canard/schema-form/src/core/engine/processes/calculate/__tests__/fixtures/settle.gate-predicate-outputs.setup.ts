import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import type { PlainNode } from '../../../../__tests__/fixtures/createPlainNode';
import { createTestTree } from '../../../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture } from '../../../../__tests__/fixtures/writeSettlementFixture';
import type { BlueprintSchema } from '../../../../structures/blueprint';
import { FieldNodeWriteKind, WriteOption } from '../../../../foundations/types/value';
import type { Validator } from '../../../validate';
import { settleFieldNodeMount } from '../../processes/translate';

/**
 * Wrap the test validator so that every guard evaluation is recorded.
 * @param calls - Receives each guard input in order
 * @returns A validator delegating to `createTestValidator`
 */
export const recordingValidator = (calls: unknown[]): Validator => {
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
export const mountAndWrite = (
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
