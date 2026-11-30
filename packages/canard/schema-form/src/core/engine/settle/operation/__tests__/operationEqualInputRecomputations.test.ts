import { describe, expect, it } from 'vitest';

import type { Settlement } from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import type { JSONSchema } from '../../../../../types';
import { operationInput } from '../../__tests__/fixtures/operationInput';
import { operation as settle } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';

/**
 * Settle a sequence of operations and return what the last one hands to publication.
 * @param schema - Authored form
 * @param operations - Load first, then the operations in call order
 * @returns The formula pointers the last operation names as recomputed with the same inputs at both endpoints
 */
const settleAll = (schema: JSONSchema, operations: readonly Settlement[]) => {
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  let last: ReturnType<typeof settle> | undefined;
  for (const operation of operations)
    last = settle(state, operationInput(operation));
  return last?.kind === 'settled' ? last.equalInputRecomputations : undefined;
};

describe('the recomputations an operation hands to publication', () => {
  it('names an edited formula recomputed by a middle state while its inputs are the same at both endpoints', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        k: { type: 'boolean' },
        m: { type: 'string', default: 'on', controls: { active: '../k === true' } },
        n: {
          type: 'string',
          controls: { active: "../k !== true || ../m === 'on'" },
        },
        t: {
          type: 'string',
          controls: { derived: "../n === undefined ? 'gone' : ../n" },
        },
      },
    };
    expect(
      settleAll(schema, [
        { kind: 'load', value: { k: false, n: 'x' } },
        { path: '/t', value: '99' },
        { path: '/k', value: true },
      ]),
    ).toEqual(new Set(['/t']));
  });

  it('names no formula whose inputs differ between the endpoints', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        a: { type: 'number' },
        x: { type: 'number', controls: { derived: '../a + 1' } },
      },
    };
    expect(
      settleAll(schema, [
        { kind: 'load', value: { a: 1 } },
        { path: '/x', value: 50 },
        { path: '/a', value: 9 },
      ]),
    ).toBeUndefined();
  });
});
