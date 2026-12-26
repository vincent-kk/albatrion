import { OPERATION_REPORT_FAILURE } from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import type { Report } from '../../../../../structures/contract/types/operationOutcome';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import { orderByLayout } from '../../../utils/lifetimes/orderByLayout';
import { readFailureAddress } from './readFailureAddress';

/**
 * Collect the formulas and flags that threw, each with the address of the row it threw in.
 * @param engineState - The compiled rules, the lifetimes and the causes of this operation.
 * @returns One report per occurrence, by the authored order of the fields and then by layout.
 */
export function collectRuleFailureReports(
  engineState: EngineState,
): Extract<Report, { kind: 'failure' }>[] {
  const { state, compiled } = engineState;
  const causes = state?.ruleFailures;
  if (!state || !causes?.size) return [];
  const byField = new Map<number, number[]>();
  for (const id of [...causes.keys()].sort((left, right) => left - right)) {
    const site = compiled.sites.get(state.template[id])!.get(state.local[id])!;
    const field = state.instanceMap[id][site.field];
    const rules = byField.get(field);
    if (rules) rules.push(id);
    else byField.set(field, [id]);
  }
  return orderByLayout(state, [], new Set(byField.keys()))
    .flatMap((field) => {
      const host = readFailureAddress(engineState, state, field);
      return byField.get(field)!.map((id) => {
        const { subject, expression } = compiled.sites
          .get(state.template[id])!
          .get(state.local[id])!;
        return {
          kind: OPERATION_REPORT_FAILURE,
          subject,
          host,
          schemaPath: expression.schemaPath,
          cause: causes.get(id),
        } as const;
      });
    })
    .sort((left, right) =>
      compiled.compareContributions(
        left.host.edge.contributions[0],
        right.host.edge.contributions[0],
      ),
    );
}
