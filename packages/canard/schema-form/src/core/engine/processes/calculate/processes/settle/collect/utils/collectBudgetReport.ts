import {
  BUDGET_PHASE_STRUCTURE,
  BUDGET_PHASE_WAVE,
  OPERATION_REPORT_BUDGET,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import type { Report } from '../../../../structures/contract/types/operationOutcome';
import type { State } from '../../../../structures/state/types/state';
import { WAVE_LIMIT } from '../../constants/waveLimit';
import { collectBudgetParticipants } from './collectBudgetReport/collectBudgetParticipants';

/**
 * Describe the limit that ended a settlement: the wave limit with the number of waves, or the structure limit, each
 * with the rules and conditions that still changed something in the last wave.
 * @param state - The core state inside the failed input.
 * @returns The report.
 */
export function collectBudgetReport(state: State): Report {
  const participants = collectBudgetParticipants(state);
  if (state.work.exceeded === 'structureLimit')
    return {
      kind: OPERATION_REPORT_BUDGET,
      phase: BUDGET_PHASE_STRUCTURE,
      cause: 'structureLimit',
      participants,
    };
  return {
    kind: OPERATION_REPORT_BUDGET,
    phase: BUDGET_PHASE_WAVE,
    cause: 'waveLimit',
    iterations: WAVE_LIMIT,
    participants,
  };
}
