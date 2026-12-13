import { FormErrorCode, FormWarningCode, SchemaFormError } from '@/schema-form/errors';
import { resolvePointer } from '@/schema-form/helpers/jsonPointer';

import type { FieldNodeRecord, Publication } from '../../../../../record';
import type { RecordBinding } from '../../../../types/recordBinding';
import type { Report } from '../../../../types/engineContract/operationOutcome';
import { appendPublicationFailure } from '../../delivery/appendPublicationFailure';
import { queueWholeValueWarning } from '../../warnings/queueWholeValueWarning';
import { publishBudgetFailure } from './publishBudgetFailure';

const MESSAGES: Readonly<Record<string, string>> = { derived: 'Derive expression failed at ', handler: 'Derive expression failed at ', flag: 'State key expression failed at ', gate: 'Active expression failed at ', guard: 'Gate evaluation failed at ', resolver: 'Inactive value resolver failed at ' };

/**
 * Deliver an outcome's reports in their order (`SettledOutcome.reports`; codes NON_JSON_WHOLE_VALUE and EXPRESSION_THREW):
 * a refused value warns at its address; a formula failure becomes the publication's failure at its host, carrying its
 * cause, host path and authored address; a budget report becomes the publication's budget failure. A refused
 * resolver write warns at its target address.
 * @param reports - The outcome's reports.
 * @param delivery - The publication being assembled; gains failures and its cause.
 * @param binding - The published lifetime records.
 * @throws Error for a report kind this publisher does not deliver yet
 */
export function publishOutcomeReports<Self extends FieldNodeRecord<Self>>(reports: readonly Report[], delivery: Publication<Self>, binding: RecordBinding<Self>): void {
  for (const [index, report] of reports.entries()) {
    if (report.kind === 'valueRefused') queueWholeValueWarning(delivery.root.runtime, report.path);
    else if (report.kind === 'writeRefused' && report.writer === 'resolver') {
      delivery.root.runtime.chainOccurrences?.push({
        kind: 'record',
        record: {
          level: 'warning', code: FormWarningCode.WriteInInactiveResolver, path: report.path,
          details: { path: report.path }, message: 'A write inside an inactive value resolver has no effect',
        },
      });
    }
    else if (report.kind === 'writeRefused' && report.writer === 'handler') {
      delivery.root.runtime.chainOccurrences?.push({
        kind: 'record', record: {
          level: 'warning', code: FormErrorCode.WriteInObserver, path: report.path, schemaPath: report.schemaPath,
          details: { path: report.path }, message: 'A write inside an injectTo handler has no effect',
        },
      });
    } else if (report.kind === 'injectTarget') {
      const { host, schemaPath, targetPath } = report;
      const details = { path: resolvePointer(host.path, targetPath), sourcePath: host.path, schemaPath, cause: targetPath };
      appendPublicationFailure(delivery, new SchemaFormError(FormErrorCode.InjectTargetMissing, `Injection target missing at ${schemaPath}`, details), 'injectTarget', `injectTarget:${index}`);
    } else if (report.kind === 'virtualValues') {
      const { host, schemaPath, sourcePath: path, expectedLength, received } = report;
      const details = { path, schemaPath, sourcePath: host.path, expectedLength, received, cause: received };
      appendPublicationFailure(delivery, new SchemaFormError(FormErrorCode.InvalidVirtualNodeValues, `Invalid virtual node values at ${path}`, details), 'writeShape', `virtualValues:${index}`);
    } else if (report.kind === 'failure' && MESSAGES[report.subject]) {
      const details = { cause: report.cause, path: report.host.path, schemaPath: report.schemaPath, ...(report.target && { targetPath: report.target.path }) };
      const code = report.subject === 'guard' ? FormErrorCode.GuardFailed : FormErrorCode.ExpressionThrew;
      const location = report.subject === 'resolver' ? report.host.path : report.schemaPath;
      appendPublicationFailure(delivery, new SchemaFormError(code, MESSAGES[report.subject] + location, details), 'expression');
    } else if (report.kind === "typeConflict") {
      const path = binding.records.get(report.ref)?.path;
      if (path !== undefined) {
        const error = new SchemaFormError(FormErrorCode.SharedNodeConflict, "Active declarations conflict at " + path, { path, schemaPath: report.schemaPath });
        appendPublicationFailure(delivery, error, "sharedConflict");
      }
    } else if (report.kind === 'recursiveShape') {
      const { path, sourcePath, schemaPath } = report;
      const details = { path, ...(sourcePath !== undefined && { sourcePath, schemaPath }) };
      appendPublicationFailure(delivery, new SchemaFormError(FormErrorCode.RecursiveShapeDiverged, `Recursive shape diverged at ${path}`, details), 'expression');
    } else if (report.kind === 'budget') publishBudgetFailure(report, delivery);
    else throw new Error(`unsupported: report ${report.kind}`);
  }
}
