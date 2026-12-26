import type { State } from '../../../../../structures/state/types/state';
import { divideLoaded } from './divideLoaded';
import { divideObject } from './divideObject';
import { readDecided } from './readDecided';

/**
 * Divide the objects written where none was by the declarations that apply now. Those that left with the step were
 * divided before it (`divideLeaving`).
 * @param state - The state after a layout step; empties `received`, journals the records and the originals.
 */
export function divideReceived(state: State): void {
  const { received, loaded } = state.work;
  if (received.size === 0) return;
  const waiting = loaded.length;
  const read = readDecided(state);
  for (const id of received) divideObject(state, id, read);
  received.clear();
  divideLoaded(state, state, loaded.splice(waiting), read);
}
