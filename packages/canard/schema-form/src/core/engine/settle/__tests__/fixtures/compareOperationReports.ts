import { expect } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import type { Result } from '../../../__tests__/step-reference/types';
import type { SettlementOutcome } from '../../types/operation';

/**
 * Compare names and locations of failed declaration occurrences and budget reports.
 * @param actual - Product outcome before the public edge formats errors
 * @param reference - Independent result of the same member
 */
export function compareOperationReports(
  actual: Extract<SettlementOutcome, { kind: 'settled' }>,
  reference: Result,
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
  const expected =
    reference.failures?.map((failure) => ({
      path: failure.path,
      schemaPath: failure.schemaPath,
      ...(failure.kind === 'injectTarget'
        ? {
            code: failure.code,
            cause: failure.details.cause,
            sourcePath: failure.details.sourcePath,
          }
        : {
            code:
              failure.kind === 'injectVirtual'
                ? failure.code
                : failure.kind === 'gate' && failure.schemaPath.endsWith('/if')
                  ? FormErrorCode.GuardFailed
                  : FormErrorCode.ExpressionThrew,
          }),
    })) ?? [];
  expect(declarations).toEqual(expected);

  const budget = actual.reports.find((report) => report.kind === 'budget');
  expect(budget?.phase).toBe(reference.error?.kind);
  if (!budget || !reference.error) return;
  const materialization = budget.phase === 'materialize';
  expect(
    budget.participants.map(({ path, schemaPath }) => ({
      path,
      ...(materialization && { schemaPath }),
    })),
  ).toEqual(
    reference.error.members.map(({ path, schemaPath }) => ({
      path,
      ...(materialization && { schemaPath }),
    })),
  );
}
