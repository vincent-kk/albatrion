import type { Report } from '../../../../structures/contract/types/operationOutcome';
import type { EngineState } from '../../../../structures/state/types/engineState';
import { collectGateFailureReports } from './collectFailureReports/collectGateFailureReports';
import { collectRuleFailureReports } from './collectFailureReports/collectRuleFailureReports';
import { collectSelectedFailures } from './collectFailureReports/collectSelectedFailures';

/**
 * Deliver surviving rule failures in authored declaration order. Repeated instances of a declaration retain their
 * layout order.
 * @param engineState - The engine state; reads the causes recorded in this operation and the compiled facts.
 * @returns The failure reports in delivery order.
 */
export function collectFailureReports(
  engineState: EngineState,
): Extract<Report, { kind: 'failure' }>[] {
  return [
    ...collectRuleFailureReports(engineState),
    ...collectGateFailureReports(engineState),
    ...collectSelectedFailures(engineState),
  ];
}
