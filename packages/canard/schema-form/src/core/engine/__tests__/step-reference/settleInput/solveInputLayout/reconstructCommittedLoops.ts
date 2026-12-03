import { indexReadings } from '../../indexReadings';
import { listFields } from '../../listFields';
import { type SolveContext, type SolveRegisters, solve } from '../../solve';
import type { CompletedLoop } from '../../solve/CompletedLoop';
import type { State, Template } from '../../types';

/**
 * Reconstruct the loop registers that the incoming committed layout can supply.
 * @param template - Form's authored declarations.
 * @param state - Incoming sources, remembered comparison keys and committed readings.
 * @param settings - Current scheduling switches, used for the independent replay.
 * @returns Completed registers eligible for comparison with the next layout.
 */
export function reconstructCommittedLoops(
  template: Template,
  state: State,
  settings: Pick<SolveContext, 'shuffle' | 'undecidedDirectStartsLive'>,
): readonly CompletedLoop[] {
  const registers: SolveRegisters = {
    loopBudget: new Map(),
    tupleEvaluations: new Map(),
  };
  solve(
    listFields(template, state.sources),
    {
      shuffle: settings.shuffle,
      undecidedDirectStartsLive: settings.undecidedDirectStartsLive,
      previous: indexReadings(state.committed),
      keys: state.memory.keys,
      whole: new Set(),
      context: state.context,
      automatic: state.disableAutomaticWrites ? 'off' : 'on',
    },
    registers,
  );
  return (
    registers.completedLoops?.filter(({ needsRetry }) => !needsRetry) ?? []
  );
}
