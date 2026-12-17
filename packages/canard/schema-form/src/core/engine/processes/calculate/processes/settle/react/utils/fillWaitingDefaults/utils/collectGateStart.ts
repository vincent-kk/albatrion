import type { State } from '../../../../../../structures/state/types/state';
import { pushGates } from './reachMembers/pushGates';

/**
 * The occurrences a waiting search starts from for a field: the liveness gates of the field and of its ancestors
 * (own gates and branch gates), and, when asked, the active gate of the group whose default it takes. The list is
 * created with its first start, so a field under no gate allocates nothing.
 * @param state - The mounted state; read only.
 * @param fieldOccurrence - A field occurrence with a default.
 * @param group - Whether the gate of the field's group default is a start too (true while the field is in P).
 * @returns The start occurrences, in ancestor order, or null when there is none; the caller's search consumes the array.
 */
export function collectGateStart(
  state: State,
  fieldOccurrence: number,
  group: boolean,
): number[] | null {
  const graph = state.template[fieldOccurrence];
  const local = state.local[fieldOccurrence];
  let start = graph.hasOuterWaitingGates || graph.waitingGates?.has(local) ? pushGates(state, null, fieldOccurrence, group) : null;
  const gd = graph.groupDefault[local];
  if (group && gd !== null && gd[0] >= 0) (start ??= []).push(state.instanceMap[fieldOccurrence][gd[0]]);
  return start;
}
