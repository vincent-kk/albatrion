import type { State } from '../../../../structures/state/types/state';
import { enqueue } from '../queue/enqueue';
import { markAncestorRules } from '../queue/markAncestorRules';
import { listChanged } from './listChanged';
import { journalWrite } from '../journal/journalWrite';

/**
 * Record that an occurrence's read value changed in this revision: list it for the commit and let its produced
 * container (itself or its parent) rebuild at its rank.
 * @param state - The state; stamps `changedAt` (journaled) and may queue the occurrence or its parent.
 * @param id - A live occurrence id whose value was just written.
 */
export function markChanged(state: State, id: number) {
  state.injections?.dirty.add(id);
  if (state.graph.hasContainerInjections) markAncestorRules(state, id);
  listChanged(state, id);
  // A produced container's output is decided at its rank; its readers see a change only if it differs.
  if (state.template[id].produced[state.local[id]]) {
    enqueue(state, id);
    return;
  }
  if (state.changedAt[id] !== state.revision) {
    journalWrite(state, state.changedAt, id, state.changedAt[id]);
    state.changedAt[id] = state.revision;
  }
  const up = state.parent[id];
  if (up >= 0 && state.template[up].produced[state.local[up]]) enqueue(state, up);
}
