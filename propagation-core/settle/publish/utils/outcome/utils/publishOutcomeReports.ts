import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';

import type { FieldNodeRecord, Publication } from '../../../../../record';
import type { Report } from '../../../../types/engineContract/operationOutcome';
import { appendPublicationFailure } from '../../delivery/appendPublicationFailure';
import { queueWholeValueWarning } from '../../warnings/queueWholeValueWarning';
import { publishBudgetFailure } from './publishBudgetFailure';

const MESSAGES: Readonly<Record<string, string>> = { derived: 'Derive expression failed at ', flag: 'State key expression failed at ' };

/**
 * Deliver an outcome's reports in their order (`SettledOutcome.reports`; codes NON_JSON_WHOLE_VALUE and EXPRESSION_THREW):
 * a refused value warns at its address; a formula failure becomes the publication's failure at its host, carrying its
 * cause, host path and authored address; a budget report becomes the publication's budget failure. Reports of other
 * kinds do not arise in the compiled scope and are refused.
 * @param reports - The outcome's reports.
 * @param delivery - The publication being assembled; gains failures and its cause.
 * @throws Error for a report kind this publisher does not deliver yet
 */
export function publishOutcomeReports<Self extends FieldNodeRecord<Self>>(reports: readonly Report[], delivery: Publication<Self>): void {
  for (const report of reports) {
    if (report.kind === 'valueRefused') queueWholeValueWarning(delivery.root.runtime, report.path);
    else if (report.kind === 'failure' && MESSAGES[report.subject]) {
      const details = { cause: report.cause, path: report.host.path, schemaPath: report.schemaPath };
      appendPublicationFailure(delivery, new SchemaFormError(FormErrorCode.ExpressionThrew, MESSAGES[report.subject] + report.schemaPath, details), 'expression');
    } else if (report.kind === 'budget') publishBudgetFailure(report, delivery);
    else throw new Error(`unsupported: report ${report.kind}`);
  }
}
