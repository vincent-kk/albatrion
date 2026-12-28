import type { EngineState } from '../../../../structures/state/types/engineState';
import type { PlacedReport } from '../../../../structures/state/types/operationReports';
import { collectGateFailureReports } from './collectFailureReports/collectGateFailureReports';
import { collectRuleFailureReports } from './collectFailureReports/collectRuleFailureReports';
import { collectSelectedFailures } from './collectFailureReports/collectSelectedFailures';

/**
 * List the rule failures that survive the operation.
 * @param engineState - The engine state; reads the causes recorded in this operation and the compiled facts.
 * @returns The failure reports, in no order.
 */
export function collectFailureReports(
  engineState: EngineState,
): PlacedReport[] {
  return [
    ...collectRuleFailureReports(engineState),
    ...collectGateFailureReports(engineState),
    ...collectSelectedFailures(engineState),
  ];
}
