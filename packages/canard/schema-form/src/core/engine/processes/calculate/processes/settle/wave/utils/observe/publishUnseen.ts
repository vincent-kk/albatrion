import type { State } from '../../../../../structures/state/types/state';
import { isOutputRead } from '../../../utils/outputs/isOutputRead';
import { renewOutput } from '../publish/renewOutput';

/**
 * Bring the output of a container up to date for the handlers, everything below it first, where something changed since they
 * last read it. One that a rule reads is up to date already.
 * @param state - The state at the start of a wave; journals `solved`, and takes the containers off `unseenChanges`.
 * @param id - An occurrence; one nothing is noted for stays as it is.
 * @param read - Which containers a rule reads, shared by the calls of one wave.
 */
export function publishUnseen(
  state: State,
  id: number,
  read: Map<number, boolean>,
): void {
  const unseen = state.injections!.unseenChanges;
  const children = unseen.get(id);
  if (children === undefined) return;
  unseen.delete(id);
  for (const child of children) publishUnseen(state, child, read);
  if (!isOutputRead(state, id, read)) renewOutput(state, id, children);
}
