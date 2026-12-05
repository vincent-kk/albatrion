import { expect, it, vi } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { selfReadingRecursiveNode } from '../../../__tests__/fixtures/selfReadingRecursiveNode';
import { writeSettlementFixture } from '../../../__tests__/fixtures/writeSettlementFixture';
import { FieldNodeWriteKind, WriteOption } from '../../../types/value';

/** Peak loop charge observed during the field write. */
const measurement = vi.hoisted(() => ({ peak: 0 }));

vi.mock('../utils/graph/chargeLoopEvaluation', async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import('../utils/graph/chargeLoopEvaluation')
    >();
  const chargeLoopEvaluation: typeof actual.chargeLoopEvaluation = (
    budget,
    member,
    inputs,
  ) => {
    const admitted = actual.chargeLoopEvaluation(budget, member, inputs);
    measurement.peak = Math.max(measurement.peak, budget.get(member)?.count ?? 0);
    return admitted;
  };
  return { ...actual, chargeLoopEvaluation };
});

it('reports recursive materialization while retaining the gate charge across restarts', () => {
  const { root } = createTestTree(selfReadingRecursiveNode);
  expect(() =>
    writeSettlementFixture(
      root,
      { hasChild: true },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    ),
  ).toThrow(
    expect.objectContaining({
      code: FormErrorCode.BudgetExceeded,
      details: expect.objectContaining({
        phase: 'materialize',
        members: [
          expect.objectContaining({
            path: '/child'.repeat(66),
            schemaPath: '#/$defs/Node/if',
          }),
        ],
      }),
    }),
  );
  expect(measurement.peak).toBeGreaterThan(0);
  expect(measurement.peak).toBeLessThanOrEqual(2);
});
