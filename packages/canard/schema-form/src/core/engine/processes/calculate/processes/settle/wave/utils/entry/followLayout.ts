import type { State } from '../../../../../structures/state/types/state';
import { applyStructure } from '../structure/applyStructure';
import { divideDecided } from './divideDecided';
import { divideReceived } from './divideReceived';

/**
 * Let the fields follow the conditions just decided and divide what the input brought by them.
 * @param state - The state after a decision; `loaded` keeps what lies in a row that shows only with the next step.
 */
export function followLayout(state: State): void {
  applyStructure(state);
  divideReceived(state);
  divideDecided(state);
}
