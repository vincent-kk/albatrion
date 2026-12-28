import type { State } from '../../../../structures/state/types/state';
import { isOutputRead } from '../outputs/isOutputRead';
import { noteUnseen } from '../outputs/noteUnseen';
import { queueOutput } from '../outputs/queueOutput';
import { markAncestorRules } from '../queue/markAncestorRules';
import { listChanged } from './listChanged';

/**
 * Record that an occurrence's read value changed: list it for the commit and let the kept output of the container it is,
 * or lies in, be published again.
 * @param state - The state; the container may join `publishQueue`.
 * @param id - An occurrence whose value was just written.
 */
export function markChanged(state: State, id: number) {
  const unseen = state.injections?.unseen;
  if (unseen !== undefined) noteUnseen(state, unseen, id);
  if (state.graph.hasContainerInjections) markAncestorRules(state, id);
  listChanged(state, id);
  // Readers of a container see a change only if its published output differs.
  const up = state.parent[id];
  if (isOutputRead(state, id)) queueOutput(state, id, id);
  else if (isOutputRead(state, up)) queueOutput(state, up, id);
}
