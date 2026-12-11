import type { Report } from '../../../../../types/engineContract/operationOutcome';
import type { EngineState } from '../../../../types/engineState';
import { formatPath } from './formatPath';
import { toOccurrenceRef } from './toOccurrenceRef';

/**
 * Read the failures that survived the operation (MODEL "A declaration that throws"): one report per formula
 * occurrence whose latest evaluation threw, at its field as host, in field preorder and then occurrence order (the
 * compiled scope binds one contribution per rule, so the comparator's first key orders as the fields do).
 * @param state - The engine state; reads the failure sink and the compiled facts.
 * @returns The failure reports in delivery order.
 */
export function collectFailureReports(state: EngineState): Report[] {
  const { causes, sites } = state.compiled.failures;
  if (!causes.size) return [];
  const occurrences = [...causes.keys()].sort((left, right) => sites.get(left)!.field - sites.get(right)!.field || left - right);
  return occurrences.map((occurrence) => {
    const site = sites.get(occurrence)!;
    const facts = state.compiled.fields[site.field];
    const host = { path: formatPath(facts.segments), edge: facts.edge, ref: toOccurrenceRef(site.field) };
    return { kind: 'failure', subject: site.subject, host, schemaPath: site.expression.schemaPath, cause: causes.get(occurrence) };
  });
}
