import type { State } from '../../../../../structures/state/types/state';
import { admitInstance } from '../admitInstance';
import { journalWrite } from '../../journal/journalWrite';

/**
 * Admit a field that has just turned live at its address, recording its appearance when it was not live at operation
 * entry (MODEL 245, defaults: a field appears when its instance was absent at operation entry).
 * @param state - The mounted state. On appearance journals and stamps `appearedAt` and records default candidates; admits the
 * instance through `admitInstance`. Does nothing when `on` is false.
 * @param id - The field's occurrence id, after `recordFlip`.
 * @param on - The field's new liveness.
 * @returns Whether the field appears.
 */
export function admitLive(state: State, id: number, on: boolean): boolean {
  const appears = on && !state.wasLive[id];
  if (on) {
    if (appears) {
      journalWrite(state, state.appearedAt, id, state.appearedAt[id]);
      state.appearedAt[id] = state.operation;
      if (state.template[id].defaultFields?.has(state.local[id])) state.appeared.push(id);
    }
    admitInstance(state, id);
  }
  return appears;
}
