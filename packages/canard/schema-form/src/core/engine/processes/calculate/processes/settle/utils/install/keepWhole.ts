import { isPlainObject } from '@winglet/common-utils/filter';

import { OBJECT } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { setStored } from '../cells/setStored';
import { keepOwnKeys } from './keepOwnKeys';
import { receiveObject } from './receiveObject';

/**
 * Leave an object written where another type shows to the address as a whole: once the address shows an object, every
 * name is a key of it until a field opens there. One that arrives where no object was is divided after the layout step,
 * because declarations in conflict still offer the names.
 * @param state - The state after the value was installed; journals the source.
 * @param id - The live occurrence of another type.
 * @param isReceived - Whether the address held no object before the write.
 */
export function keepWhole(state: State, id: number, isReceived: boolean): void {
  const map = state.instanceMap[id];
  const layout = state.selectionAt[id]?.twins.find(
    (twin) => state.kind[map[twin]] === OBJECT,
  );
  if (layout === undefined) return;
  const slot = state.slot[id];
  const source = state.stored[slot];
  if (isReceived && isPlainObject(source) && state.graph.hasConditions)
    return receiveObject(state, map[layout], source, () => false);
  setStored(
    state,
    slot,
    keepOwnKeys(state, map[layout], source, () => false),
  );
}
