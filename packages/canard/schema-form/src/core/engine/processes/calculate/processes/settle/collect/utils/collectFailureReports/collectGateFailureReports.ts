import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { PlacedReport } from '../../../../../structures/state/types/operationReports';
import { readGateFailure } from './readGateFailure';

/**
 * Collect the conditions that threw, each with the address and the live ref of the field that has it.
 * @param engineState - The compiled rules, final lifetimes and per-operation gate failure records.
 * @returns One report per condition, in the order they threw.
 */
export function collectGateFailureReports(
  engineState: EngineState,
): PlacedReport[] {
  const { state } = engineState;
  const placed: PlacedReport[] = [];
  for (const [gate, cause] of state?.gateFailures ?? []) {
    const { owner } = state!.template[gate];
    const id = state!.instanceMap[gate][owner[state!.local[gate]]];
    placed.push({
      id,
      report: readGateFailure(engineState, state!, id, gate, cause),
    });
  }
  return placed;
}
