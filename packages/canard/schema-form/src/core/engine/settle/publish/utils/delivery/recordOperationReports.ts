import {
  FormErrorCode,
  FormWarningCode,
  SchemaFormError,
} from '@/schema-form/errors';

import type { FieldNodeRecord, SettlementFailureCause } from '../../../../record';
import type { SettlementOutcome } from '../../../types/operation';
import type { SettlementContext } from '../../../types/settlement';
import { recordSettlementFailure } from '../../../utils/errors/recordSettlementFailure';

/**
 * Preserve the operation's scoped failure reports through the public error chain.
 * @param context - Active delivery workspace and caller address
 * @param reports - Ordered failures and refused callback writes
 */
export function recordOperationReports<Self extends FieldNodeRecord<Self>>(
  context: SettlementContext<Self>,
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
        'Settlement budget exceeded',
        {
          path: context.target.path,
          cause: failure.kind,
          members:
            report.phase === 'materialize'
              ? participants
              : participants.map(({ path }) => ({ path })),
          declarations: participants,
        },
      );
      context.exceededBudget = report.phase;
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
    recordSettlementFailure(context, error, cause, String(index));
  }
}
