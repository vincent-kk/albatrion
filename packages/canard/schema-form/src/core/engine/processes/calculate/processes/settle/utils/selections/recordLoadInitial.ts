import type { State } from '../../../../structures/state/types/state';

/**
 * Record a portion the current load or one of its defaults installed, independently of later formulas.
 * @param state - The mounted state and active load scope.
 * @param slot - The source slot initialized during the load.
 * @param value - The initial portion, including an explicitly absent one.
 */
export function recordLoadInitial(state: State, slot: number, value: unknown): void {
  if (state.loading) state.loadInitial?.set(slot, value);
}
