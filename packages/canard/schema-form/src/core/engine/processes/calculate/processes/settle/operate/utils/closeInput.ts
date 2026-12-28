import type { EngineState } from '../../../../structures/state/types/engineState';
import { clearJournal } from '../../utils/journal/clearJournal';
import { createInputRecord } from './createInputRecord';

/**
 * End an input: give up everything it noted for itself, whether it settled or not. The one place that empties the
 * records of an input, so nothing of it is left for the next one to run or to report.
 * @param engineState - The engine state after the outcome was collected and a failed input was undone. Both read the
 *   record.
 */
export function closeInput(
  engineState: Pick<EngineState, 'isSettling' | 'childLayouts' | 'state'>,
): void {
  engineState.isSettling = false;
  engineState.childLayouts?.clear();
  const { state } = engineState;
  if (!state) return;
  Object.assign(state, createInputRecord(state));
  clearJournal(state);
}
