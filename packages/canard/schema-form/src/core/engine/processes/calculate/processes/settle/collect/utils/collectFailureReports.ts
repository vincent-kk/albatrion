import {
  OPERATION_REPORT_FAILURE,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import type { Report } from '../../../../structures/contract/types/operationOutcome';
import type { EngineState } from '../../../../structures/state/types/engineState';
import { collectSelectedFailures } from './collectFailureReports/collectSelectedFailures';
import { collectGateFailureReports } from './collectFailureReports/collectGateFailureReports';
import { formatPath } from '../../../../structures/state/utils/address/formatPath';
import { toOccurrenceRef } from '../../utils/lifetimes/toOccurrenceRef';

type DeclarationFailure = Extract<Report, { kind: 'failure' }>;

/**
 * Deliver surviving rule failures in authored declaration order. Repeated instances of a declaration retain their
 * layout order (MODEL "A declaration that throws" and delivery).
 * @param engineState - The engine state; reads the failure sink and the compiled facts.
 * @returns The failure reports in delivery order.
 */
export function collectFailureReports(engineState: EngineState): DeclarationFailure[] {
  const { causes, sites } = engineState.compiled.failures;
  const occurrences = Array.from(causes?.keys() ?? []).sort((left, right) => sites.get(left)!.field - sites.get(right)!.field || left - right);
  const reports: DeclarationFailure[] = occurrences.map((occurrence) => {
    const site = sites.get(occurrence)!;
    const facts = engineState.compiled.fields[site.field];
    const host = { path: formatPath(facts.segments), edge: facts.edge, ref: toOccurrenceRef(site.field) };
    return { kind: OPERATION_REPORT_FAILURE, subject: site.subject, host, schemaPath: site.expression.schemaPath, cause: causes!.get(occurrence) };
  });
  const failures = reports.concat(collectGateFailureReports(engineState));
  if (engineState.state?.selectedFailures?.size) failures.push(...collectSelectedFailures(engineState));
  return failures;
}
