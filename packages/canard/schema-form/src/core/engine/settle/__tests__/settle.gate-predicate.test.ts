import { afterEach, describe, expect, it, vi } from 'vitest';

import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/types/value';
import { FormErrorCode } from '@/schema-form/errors';

import { createTestTree } from '../../__tests__/fixtures/createTestTree';
import { engineModes } from '../../__tests__/fixtures/engineModes';
import { settleFieldNodeMount } from '../entries';
import { createGatePredicateSchema } from './fixtures/createGatePredicateSchema';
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

// filid:contract gate-predicate
describe('unified gate predicates', () => {
  it('preserves guard failure surfaces when a selected table branch exits', () => {
    engineModes.setMode('gateSelection', 'table');
    const validator = createTestValidator();
    const compile = validator.compileGuard;
    validator.compileGuard = (schema, pointer) => {
      const guard = compile(schema, pointer);
      return (input) => {
        if ((input as { kind?: string }).kind === 'tag_1')
          throw new Error('guard failed after input changed');
        return guard(input);
      };
    };
    const { root } = createTestTree(
      createGatePredicateSchema('if', 2),
      validator,
    );
    settleFieldNodeMount(root, undefined, WriteOption.Overwrite);
    let failure: unknown;
    try {
      writeSettlementFixture(
        root.__childrenByName__!.kind,
        'tag_1',
        FieldNodeWriteKind.Input,
        WriteOption.Overwrite,
      );
    } catch (cause) {
      failure = cause;
    }
    expect(failure).toMatchObject({
      code: FormErrorCode.MultipleErrors,
      details: {
        errors: [
          { code: FormErrorCode.GuardFailed },
          { code: FormErrorCode.GuardFailed },
        ],
      },
    });
    expect(root.runtime.diagnostics).toMatchObject({
      status: 'degraded',
      cause: 'expression',
    });
    expect(root.__outputValue__).toEqual({ kind: 'tag_1' });
  });
});
