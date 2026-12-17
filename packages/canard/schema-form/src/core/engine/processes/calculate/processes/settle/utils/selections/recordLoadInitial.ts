import { UNDO } from '../../constants/journalKinds';
import type { State } from '../../../../structures/state/types/state';
import { journalCall } from '../journal/journalCall';

/**
 * Record a portion the current load or one of its defaults installed, independently of later formulas.
 * @param state - The mounted state and active load scope.
 * @param slot - The source slot initialized during the load.
 * @param value - The initial portion, including an explicitly absent one.
 */
export function recordLoadInitial(state: State, slot: number, value: unknown): void {
  const initial = state.loadInitial;
  if (!state.loading || !initial) return;
  const held = initial.has(slot);
  const before = initial.get(slot);
  initial.set(slot, value);
  journalCall(state, UNDO, () => {
    if (held) initial.set(slot, before);
    else initial.delete(slot);
  });
}
