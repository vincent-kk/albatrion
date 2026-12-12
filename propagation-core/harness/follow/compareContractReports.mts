// Unit H2: the contract counterpart of the product fixture settle/__tests__/fixtures/compareOperationReports.ts.
import { expect } from 'vitest';

import { FormErrorCode } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/errors/index.ts';
import { readReferenceBudgets } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/__tests__/fixtures/readReferenceBudgets.ts';
import { readReferenceFailure } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/__tests__/fixtures/readReferenceFailure.ts';
import type { Result, Template } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/__tests__/step-reference/types.ts';
import type { Report, SettledOutcome } from '../../settle/types/engineContract/operationOutcome.ts';

/**
 * Compare the declaration failures and budget reports of a settled contract outcome with the reference's, as the
 * product's comparison does: code, path and authored path of each failure in order (an injection target also its
 * cause and source path), and each budget's phase with its participants' paths and authored paths in order. The
 * contract's budget participant carries no `origin`, so the reference's `origin` is not compared.
 * @param actual - The settled outcome.
 * @param reference - The reference's result of the same operation.
 * @param template - The reference template, for budget participants without an authored address.
 */
export function compareContractReports(actual: SettledOutcome, reference: Result, template: Template): void {
  const declarations = actual.reports.flatMap(readDeclaration);
  const expected = (reference.failures ?? []).map((failure) => {
    const { kind: code, members: [member], ...details } = readReferenceFailure(failure);
    return { code, ...member, ...details };
  });
  expect(declarations, 'declaration reports').toStrictEqual(expected);
  const budgets = actual.reports.flatMap((report) =>
    report.kind === 'budget' ? [{ phase: report.phase, members: report.participants.map(({ path, schemaPath }) => ({ path, schemaPath })) }] : [],
  );
  const expectedBudgets = readReferenceBudgets(reference, template).map(({ phase, members }) => ({
    phase,
    members: members.map(({ path, schemaPath }) => ({ path, schemaPath })),
  }));
  expect(budgets, 'budget reports').toStrictEqual(expectedBudgets);
}

/**
 * Read one contract report in the public diagnostic vocabulary the product's comparison reads (code, path, authored
 * path; an injection target's cause and source path): a `guard` failure is GUARD_FAILED, any other failure
 * EXPRESSION_THREW, at the host's path.
 * @param report - One report of the outcome.
 * @returns The declaration failure, or none for a report that is no declaration failure
 */
function readDeclaration(report: Report): { code: string; path: string; schemaPath: string; cause?: string; sourcePath?: string }[] {
  if (report.kind === 'failure')
    return [{ code: report.subject === 'guard' ? FormErrorCode.GuardFailed : FormErrorCode.ExpressionThrew, path: report.host.path, schemaPath: report.schemaPath }];
  if (report.kind === 'injectTarget')
    return [{ code: FormErrorCode.InjectTargetMissing, path: report.host.path, schemaPath: report.schemaPath, cause: report.targetPath, sourcePath: report.host.path }];
  if (report.kind === 'virtualValues') return [{ code: FormErrorCode.InvalidVirtualNodeValues, path: report.host.path, schemaPath: report.schemaPath }];
  return [];
}
