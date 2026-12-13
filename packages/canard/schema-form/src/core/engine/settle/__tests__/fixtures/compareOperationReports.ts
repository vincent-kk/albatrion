import { expect } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { readReferenceBudgets } from '../../../__tests__/fixtures/readReferenceBudgets';
import { readReferenceFailure } from '../../../__tests__/fixtures/readReferenceFailure';
import type { Result, Template } from '../../../__tests__/step-reference/types';
import type { SettlementOutcome } from '../../types/operation';
import { readSettlementBudgets } from './readSettlementBudgets';

/**
 * Compare names and locations of failed declaration occurrences and budget reports.
 * @param actual - Product outcome before the public edge formats errors
 * @param reference - Independent result of the same member
 * @param template - Authored reference template for resolving the member's budget declarations
 */
export function compareOperationReports(
  actual: Extract<SettlementOutcome, { kind: 'settled' }>,
  reference: Result,
  template?: Template,
): void {
  const declarations = actual.reports.flatMap((report) => {
    if (report.kind !== 'declaration') return [];
    const { code, details } = report.evaluation.error;
    return [
      {
        code,
        path: details.path,
        schemaPath: details.schemaPath,
        ...(code === FormErrorCode.InjectTargetMissing && {
          cause: details.cause,
          sourcePath: details.sourcePath,
        }),
      },
    ];
  });
  const expected = (reference.failures ?? []).map((failure) => {
    const {
      kind: code,
      members: [member],
      ...details
    } = readReferenceFailure(failure);
    return { code, ...member, ...details };
  });
  expect(declarations, 'declaration reports').toStrictEqual(expected);
  expect(readSettlementBudgets(actual), 'budget reports').toStrictEqual(
    readReferenceBudgets(reference, template),
  );
}
