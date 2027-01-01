import {
  ARRAY,
  LEAF,
} from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import type { Writer } from '../../../../structures/state/types/writer';
import { endWaiting } from './endWaiting';
import { installArray } from './installValue/installArray';
import { installLeaf } from './installValue/installLeaf';
import { installObjectValue } from './installValue/installObjectValue';
import { noteTakenData } from './noteTakenData';
import { parkValue } from './parkValue';

/**
 * Install a supplied source in a fixed storage layout and its declared portions.
 * @param state - The working state and operation journal.
 * @param id - The receiving occurrence; a value for one that is not live is parked.
 * @param value - The supplied value, or undefined for a clear.
 * @param writer - Who installs it.
 */
export function installValue(
  state: State,
  id: number,
  value: unknown,
  writer: Writer,
): void {
  if (!state.live[id]) return parkValue(state, id, value, writer);
  if (writer === 'input' && state.unplaced[state.slot[id]])
    endWaiting(state, id, value);
  if (value === undefined) noteTakenData(state, id);
  const kind = state.kind[id];
  if (kind === LEAF) return installLeaf(state, id, value);
  if (kind === ARRAY) return installArray(state, id, value, writer);
  installObjectValue(state, id, value, writer);
}
