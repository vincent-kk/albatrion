import { FormErrorCode, FormWarningCode, SchemaFormError } from '@/schema-form/errors';
import { resolvePointer } from '@/schema-form/helpers/jsonPointer';
import { FORM_ERROR_LEVEL_WARNING } from '@/schema-form/constants/formError';
import {
  CHAIN_OCCURRENCE_RECORD,
} from '@/schema-form/core/engine/foundations/constants/chain';
import {
  INACTIVE_RESOLVER_WRITE_MESSAGE,
} from '@/schema-form/core/engine/foundations/constants/errorFormatting';
import {
  FAILURE_SUBJECT_GUARD,
  FAILURE_SUBJECT_HANDLER,
  FAILURE_SUBJECT_RESOLVER,
  OPERATION_REPORT_BUDGET,
  OPERATION_REPORT_FAILURE,
  OPERATION_REPORT_INJECT_TARGET,
  OPERATION_REPORT_RECURSIVE_SHAPE,
  OPERATION_REPORT_TYPE_CONFLICT,
  OPERATION_REPORT_VALUE_REFUSED,
  OPERATION_REPORT_VIRTUAL_VALUES,
  OPERATION_REPORT_WRITE_REFUSED,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import type { FieldNodeRecord, Publication } from '../../../../../../../structures/record';
import type { RecordBinding } from '../../../../../structures/binding/types/recordBinding';
import type { Report } from '../../../../../structures/contract/types/operationOutcome';
import { PUBLICATION_CAUSE_EXPRESSION } from '../../../constants/outcomeReport';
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
    if (report.kind === OPERATION_REPORT_VALUE_REFUSED) queueWholeValueWarning(delivery.root.runtime, report.path);
    else if (report.kind === OPERATION_REPORT_WRITE_REFUSED && report.writer === FAILURE_SUBJECT_RESOLVER) {
      delivery.root.runtime.chainOccurrences?.push({
        kind: CHAIN_OCCURRENCE_RECORD,
        record: {
          level: FORM_ERROR_LEVEL_WARNING, code: FormWarningCode.WriteInInactiveResolver, path: report.path,
          details: { path: report.path }, message: INACTIVE_RESOLVER_WRITE_MESSAGE,
        },
      });
    }
    else if (report.kind === OPERATION_REPORT_WRITE_REFUSED && report.writer === FAILURE_SUBJECT_HANDLER) {
      delivery.root.runtime.chainOccurrences?.push({
        kind: CHAIN_OCCURRENCE_RECORD, record: {
          level: FORM_ERROR_LEVEL_WARNING, code: FormErrorCode.WriteInObserver, path: report.path, schemaPath: report.schemaPath,
          details: { path: report.path }, message: 'A write inside an injectTo handler has no effect',
        },
      });
    } else if (report.kind === OPERATION_REPORT_INJECT_TARGET) {
      const { host, schemaPath, targetPath } = report;
      const details = { path: resolvePointer(host.path, targetPath), sourcePath: host.path, schemaPath, cause: targetPath };
      appendPublicationFailure(delivery, new SchemaFormError(FormErrorCode.InjectTargetMissing, `Injection target missing at ${schemaPath}`, details), OPERATION_REPORT_INJECT_TARGET, `injectTarget:${index}`);
    } else if (report.kind === OPERATION_REPORT_VIRTUAL_VALUES) {
      const { host, schemaPath, sourcePath: path, expectedLength, received } = report;
      const details = { path, schemaPath, sourcePath: host.path, expectedLength, received, cause: received };
      appendPublicationFailure(delivery, new SchemaFormError(FormErrorCode.InvalidVirtualNodeValues, `Invalid virtual node values at ${path}`, details), 'writeShape', `virtualValues:${index}`);
    } else if (report.kind === OPERATION_REPORT_FAILURE && MESSAGES[report.subject]) {
      const details = { cause: report.cause, path: report.host.path, schemaPath: report.schemaPath, ...(report.target && { targetPath: report.target.path }) };
      const code = report.subject === FAILURE_SUBJECT_GUARD ? FormErrorCode.GuardFailed : FormErrorCode.ExpressionThrew;
      const location = report.subject === FAILURE_SUBJECT_RESOLVER ? report.host.path : report.schemaPath;
      appendPublicationFailure(delivery, new SchemaFormError(code, MESSAGES[report.subject] + location, details), PUBLICATION_CAUSE_EXPRESSION);
    } else if (report.kind === OPERATION_REPORT_TYPE_CONFLICT) {
      const path = binding.records.get(report.ref)?.path;
      if (path !== undefined) {
        const error = new SchemaFormError(FormErrorCode.SharedNodeConflict, "Active declarations conflict at " + path, { path, schemaPath: report.schemaPath });
        appendPublicationFailure(delivery, error, "sharedConflict");
      }
    } else if (report.kind === OPERATION_REPORT_RECURSIVE_SHAPE) {
      const { path, sourcePath, schemaPath } = report;
      const details = { path, ...(sourcePath !== undefined && { sourcePath, schemaPath }) };
      appendPublicationFailure(delivery, new SchemaFormError(FormErrorCode.RecursiveShapeDiverged, `Recursive shape diverged at ${path}`, details), PUBLICATION_CAUSE_EXPRESSION);
    } else if (report.kind === OPERATION_REPORT_BUDGET) publishBudgetFailure(report, delivery);
    else throw new Error(`unsupported: report ${report.kind}`);
  }
}
