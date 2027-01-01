import { isPlainObject } from '@winglet/common-utils/filter';

import {
  ARRAY,
  LEAF,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import type { Writer } from '../../../../../structures/state/types/writer';
import { isContainer } from '../../../../../structures/state/utils/values/isContainer';
import { setLeaf } from '../../cells/setLeaf';
import { expandPropertyRegion } from '../../instances/expandPropertyRegion';
import { touchChildren } from '../../queue/touchChildren';
import { endWaiting } from '../endWaiting';
import { keepRest } from '../keepRest';
import { keepWhole } from '../keepWhole';
import { noteTakenData } from '../noteTakenData';
import { parkValue } from '../parkValue';
import { installAlternateLayouts } from './installAlternateLayouts';
import { installArray } from './installArray';
import { installLeaf } from './installLeaf';
import { installObjectValue } from './installObjectValue';

/**
 * Install a source through its selected or recursive layout.
 * @param state - The working state and operation journal.
 * @param id - The receiving occurrence; a value for one that is not live is parked.
 * @param value - The supplied value, or undefined for a clear.
 * @param writer - Who installs it.
 */
export function installLayout(
  state: State,
  id: number,
  value: unknown,
  writer: Writer,
): void {
  if (!state.live[id]) return parkValue(state, id, value, writer);
  if (writer === 'input' && state.unplaced[state.slot[id]])
    endWaiting(state, id, value);
  if (value === undefined) noteTakenData(state, id);
  const isReceived =
    writer !== 'rule' && !isPlainObject(state.stored[state.slot[id]]);
  if (state.selectionAt[id]) {
    installAlternateLayouts(state, id, value, writer);
  }
  const kind = state.kind[id];
  if (kind === LEAF) {
    installLeaf(state, id, value);
    if (writer === 'rule' && state.selectionAt[id] && isContainer(value)) {
      keepRest(state, id, value);
      setLeaf(
        state,
        id,
        state.readAccepted[id](state, id, state.stored[state.slot[id]]),
      );
    }
    return keepWhole(state, id, isReceived);
  }
  if (isPlainObject(value) && expandPropertyRegion(state, id))
    touchChildren(state, id);
  if (kind !== ARRAY) {
    installObjectValue(state, id, value, writer);
    if (writer === 'rule' && state.selectionAt[id]) keepRest(state, id, value);
    return;
  }
  installArray(state, id, value, writer);
  if (writer === 'rule' && state.selectionAt[id]) keepRest(state, id, value);
  keepWhole(state, id, isReceived);
}
