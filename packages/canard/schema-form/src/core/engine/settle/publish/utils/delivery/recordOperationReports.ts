import {
  FormErrorCode,
  FormWarningCode,
  SchemaFormError,
} from '@/schema-form/errors';
import { readFormattedPointerSegment } from '@/schema-form/helpers/jsonPointer';

import type { FieldNodeRecord, SettlementFailureCause } from '../../../../record';
import type { InstanceId } from '../../../types/address';
import type { SettlementOutcome } from '../../../types/operation';
import type { Publication } from '../../../../record';
import { SETTLEMENT_BUDGET } from '../../../utils/budget/settlementBudget';
import { comparePosition } from '../../../utils/order/comparePosition';
import { appendPublicationFailure } from './appendPublicationFailure';
import type { TypeConflict } from './readTypeConflicts';
import { queueWholeValueWarning } from '../warnings/queueWholeValueWarning';

/**
 * Preserve the operation's scoped failure reports through the public error chain.
 * A budget error has one message for every phase; its phase travels in the error's data and the diagnostics.
 * Type conflicts join the declaration reports at their fields' authored positions, so failures keep occurrence order.
 * @param context - Active delivery workspace and caller address
 * @param reports - Ordered failures and refused callback writes
 * @param conflicts - Type conflicts of the changed records in authored preorder
 * @param readRank - Authored position of a published lifetime, absent when it is not live
 */
export function recordOperationReports<Self extends FieldNodeRecord<Self>>(
  context: Publication<Self>,
  reports: Extract<SettlementOutcome, { kind: 'settled' }>['reports'],
  conflicts: readonly TypeConflict[],
  readRank: (instance: InstanceId) => readonly number[] | undefined,
): void {
  const { runtime } = context.root;
  let pending = 0;
  const appendConflictsBefore = (rank?: readonly number[]) => {
    for (; pending < conflicts.length; pending++) {
      const conflict = conflicts[pending];
      if (rank && comparePosition(conflict.rank, rank) >= 0) return;
      appendPublicationFailure(context, conflict.error, 'sharedConflict');
    }
  };
  for (const [index, report] of reports.entries()) {
    if (report.kind === 'valueRefused') {
      queueWholeValueWarning(runtime, report.path);
      continue;
    }
    if (report.kind === 'declaration') {
      const rank = readRank(report.evaluation.instance);
      if (rank) appendConflictsBefore(rank);
    }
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
        `Settlement budget exceeded at ${context.target.path}`,
        {
          path: context.target.path,
          phase: report.phase,
          cause: failure.kind,
          members:
            report.phase === 'materialize'
              ? participants
              : participants.map(({ path }) => ({ path })),
          declarations: participants,
          ...(failure.kind === 'loop' && {
            participants: participants.map(({ path, schemaPath }) => ({
              kind: readFormattedPointerSegment(schemaPath, -1) ?? '',
              path,
              schemaPath,
            })),
          }),
        },
      );
      context.exceededBudget = report.phase;
      if (failure.kind === 'loop') context.iterations = failure.iterations;
      else if (failure.kind === 'lineage' && report.phase === 'inject')
        context.iterations = SETTLEMENT_BUDGET;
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
            : error.code === FormErrorCode.InvalidVirtualNodeValues
              ? 'writeShape'
              : 'expression';
    }
    appendPublicationFailure(context, error, cause, String(index));
  }
  appendConflictsBefore();
}
