import { CELL } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { FormReading } from '../../../../../../structures/state/types/formReading';
import type { State } from '../../../../../../structures/state/types/state';
import { buildOutput } from '../../../../../../structures/state/utils/readings/buildOutput';
import { isSameOutput } from '../../../../../../structures/state/utils/values/isSameOutput';
import { noteStaleOccurrence } from '../../../../utils/snapshot/noteStaleOccurrence';
import { readCell } from '../../publish/readCell';

/**
 * Let the snapshot hold an output or a position that nothing read until now, as if it had been published with the rest of
 * it: a condition decided in this step is about to read it there.
 * @param state - The state in the layout step; the next publication compares what changes here with the state.
 * @param id - A container or a position cell. A child comes before its container and a container before its cells.
 */
export function renewSnapshot(state: State, id: number): void {
  const { snapshot } = state;
  const value = readShown(snapshot, id);
  if (isSameOutput(snapshot.solved[id], value)) return;
  noteStaleOccurrence(state, id);
  snapshot.solved[id] = value;
}
/** Build the output of a container that shows, or read the value at a position. */
function readShown(form: FormReading, id: number): unknown {
  if (form.kind[id] === CELL) return readCell(form, id);
  return form.live[id] ? buildOutput(form, id) : undefined;
}
