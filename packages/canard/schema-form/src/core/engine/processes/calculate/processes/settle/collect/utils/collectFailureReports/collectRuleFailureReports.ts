import { OPERATION_REPORT_FAILURE } from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { PlacedReport } from '../../../../../structures/state/types/operationReports';
import { readFailureAddress } from './readFailureAddress';

/**
 * Collect the formulas and flags that threw, each with the address of the row it threw in.
 * @param engineState - The compiled rules, the lifetimes and the causes of this operation.
 * @returns One report per occurrence, in the order they threw.
 */
export function collectRuleFailureReports(
  engineState: EngineState,
): PlacedReport[] {
  const { state, compiled } = engineState;
  const placed: PlacedReport[] = [];
  for (const [rule, cause] of state?.ruleFailures ?? []) {
    const { field, subject, expression } = compiled.sites
      .get(state!.template[rule])!
      .get(state!.local[rule])!;
    const id = state!.instanceMap[rule][field];
    placed.push({
      id,
      report: {
        kind: OPERATION_REPORT_FAILURE,
        subject,
        host: readFailureAddress(engineState, state!, id),
        schemaPath: expression.schemaPath,
        cause,
      },
    });
  }
  return placed;
}
