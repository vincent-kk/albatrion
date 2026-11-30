import {
  FormErrorCode,
  FormWarningCode,
  SchemaFormError,
} from '@/schema-form/errors';

import type { FieldNodeRecord, SettlementFailureCause } from '../../../../record';
import type { SettlementOutcome } from '../../../types/operation';
import type { Publication } from '../../../../record';
import { appendPublicationFailure } from './appendPublicationFailure';

/** A budget report of a settled operation. */
type BudgetReport = Extract<
  Extract<SettlementOutcome, { kind: 'settled' }>['reports'][number],
  { kind: 'budget' }
>;

/**
 * Name the exhausted budget as the package names it to consumers.
 * @param report - Budget report with its phase, failure and participants
 * @returns `Derive` for injections, formula arrays and loops with a derived member; `Transition` for defaults;
 * `Host wheel` for a loop of conditions alone; `Settlement` for a demanded recursive shape
 */
const nameBudget = (report: BudgetReport): string => {
  if (report.phase === 'default') return 'Transition';
  if (report.phase === 'materialize') return 'Settlement';
  if (report.phase === 'inject' || report.failure.kind === 'arrayExpansion')
    return 'Derive';
  return report.participants.some(({ schemaPath }) =>
    schemaPath.endsWith('/derived'),
  )
    ? 'Derive'
    : 'Host wheel';
};

/**
 * Preserve the operation's scoped failure reports through the public error chain.
 * @param context - Active delivery workspace and caller address
 * @param reports - Ordered failures and refused callback writes
 */
export function recordOperationReports<Self extends FieldNodeRecord<Self>>(
  context: Publication<Self>,
  reports: Extract<SettlementOutcome, { kind: 'settled' }>['reports'],
): void {
  const { runtime } = context.root;
  for (const [index, report] of reports.entries()) {
    if (
      report.kind === 'resolverWriteRefused' ||
      report.kind === 'handlerWriteRefused'
    ) {
      const handler = report.kind === 'handlerWriteRefused';
      runtime.chainOccurrences?.push({
        kind: 'record',
        record: {
          level: 'warning',
          code: handler
            ? FormErrorCode.WriteInObserver
            : FormWarningCode.WriteInInactiveResolver,
          path: report.path,
          ...(handler && { schemaPath: report.rule.schemaPath }),
          details: { path: report.path },
          message: handler
            ? 'A write inside an injectTo handler has no effect'
            : 'A write inside an inactive value resolver has no effect',
        },
      });
      continue;
    }
    let error: SchemaFormError;
    let cause: SettlementFailureCause;
    if (report.kind === 'budget') {
      const { failure, participants } = report;
      error = new SchemaFormError(
        FormErrorCode.BudgetExceeded,
        `${nameBudget(report)} budget exceeded at ${context.target.path}`,
        {
          path: context.target.path,
          cause: failure.kind,
          members:
            report.phase === 'materialize'
              ? participants
              : participants.map(({ path }) => ({ path })),
          declarations: participants,
          ...(failure.kind === 'loop' && {
            participants: participants.map(({ path, schemaPath }) => ({
              kind: schemaPath.slice(schemaPath.lastIndexOf('/') + 1),
              path,
              schemaPath,
            })),
          }),
        },
      );
      context.exceededBudget = report.phase;
      if (failure.kind === 'loop') context.iterations = failure.iterations;
      cause = 'budget';
    } else if (report.kind === 'recursiveShape') {
      error = report.error;
      cause = 'writeShape';
    } else {
      error = report.evaluation.error;
      cause =
        error.code === FormErrorCode.InjectTargetMissing
          ? 'injectTarget'
          : error.code === FormErrorCode.SharedNodeConflict
            ? 'sharedConflict'
            : 'expression';
    }
    appendPublicationFailure(context, error, cause, String(index));
  }
}
