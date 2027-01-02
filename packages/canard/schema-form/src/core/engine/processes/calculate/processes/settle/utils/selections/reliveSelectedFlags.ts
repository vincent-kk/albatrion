import type { State } from '../../../../structures/state/types/state';
import { readSelection } from '../../../../structures/state/utils/selections/readSelection';
import { setFlagAttachment } from './setFlagAttachment';

/**
 * Update presentation attachments when a selected field enters or leaves.
 * @param state - The active Solve.
 * @param id - The field changing liveness.
 * @param live - The field's new liveness.
 */
export function reliveSelectedFlags(state: State, id: number, live: boolean): void {
  const selection = readSelection(state, id);
  if (!selection) return;
  const current = state.instanceMap[id][selection.field];
  if (current !== id && (live || selection.field >= 0)) return;
  for (const flag of selection.flagCells) setFlagAttachment(state, state.instanceMap[id][flag], live);
}
