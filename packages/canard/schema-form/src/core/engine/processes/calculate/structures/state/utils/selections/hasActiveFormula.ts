import type { State } from '../../types/state';
import { readSelection } from './readSelection';

/**
 * Tell whether the selected row of a conditional formula has a derived rule.
 * @param state - The active state.
 * @param id - The mounted field with a compiled conditional formula.
 * @returns True if its current selection supplies the formula.
 */
export function hasActiveFormula(state: State, id: number): boolean {
  return readSelection(state, id)?.derived !== undefined;
}
