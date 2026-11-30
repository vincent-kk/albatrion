import {
  FormErrorCode,
  FormWarningCode,
  SchemaFormError,
} from '@/schema-form/errors';
import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import type { FieldNodeRecord, SettlementFailureCause } from '../../../record';
import type { SettlementOutcome } from '../../types/operation';
import type { SettlementContext } from '../../types/settlement';
import type { PublishedReadings } from '../../types/solvedState';
import { recordSettlementFailure } from '../errors/recordSettlementFailure';

/**
 * Preserve the operation's scoped failure reports through the public error chain.
 * @param context - Active delivery workspace and caller address
 * @param published - Current endpoint used for budget participant addresses
 * @param reports - Ordered failures and refused callback writes
 */
export function recordOperationReports<Self extends FieldNodeRecord<Self>>(
  context: SettlementContext<Self>,
  published: PublishedReadings,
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
      const { failure } = report;
      const members =
        failure.kind === 'arrayExpansion' ? [failure.formula] : failure.members;
      const paths = members.map(
        ({ instance }) => published.fields.get(instance)?.path,
      );
      const declarations = members.map(({ schemaPath }, index) => ({
        schemaPath,
        path: paths[index] && joinPointer(paths[index].map(String)),
      }));
      error = new SchemaFormError(
        FormErrorCode.BudgetExceeded,
        'Settlement budget exceeded',
        {
          path: context.target.path,
          cause: failure.kind,
          members:
            failure.kind === 'lineage' &&
            failure.members.every(
              ({ materializedPath }) => materializedPath === undefined,
            )
              ? declarations.map(({ path }) => ({ path }))
              : declarations,
          declarations,
        },
      );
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
