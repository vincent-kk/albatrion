import type { Report } from '../../../../structures/contract/types/operationOutcome';
import type { EngineState } from '../../../../structures/state/types/engineState';
import { collectBudgetReport } from './collectBudgetReport';
import { collectOperationReports } from './collectOperationReports';
import { orderGateReports } from './collectOutcome/orderGateReports';

/**
 * Collect what an input that could not settle has to say: the warnings and thrown expressions of its settlement, then
 * the budget error. The occurrences it created are named by address, so this runs before they are undone.
 * @param engineState - The engine state inside the failed input.
 * @returns The reports in delivery order; the budget error is the last one.
 */
export function collectDiscardedReports(
  engineState: EngineState,
): readonly Report[] {
  const state = engineState.state!;
  return [
    ...orderGateReports(
      engineState,
      state,
      collectOperationReports(engineState, state),
    ),
    collectBudgetReport(state),
  ];
}
