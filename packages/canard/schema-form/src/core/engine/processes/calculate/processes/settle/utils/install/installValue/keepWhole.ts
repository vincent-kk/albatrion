import { OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { setStored } from '../../cells/setStored';
import { keepOwnKeys } from '../keepOwnKeys';

/**
 * Leave an object that a value of another type holds to the address as a whole. Nothing below it is a field's: once the
 * address shows an object, every name is a key of it until a field opens there.
 * @param state - The state after the value was installed; journals the source.
 * @param id - The live occurrence of another type.
 */
export function keepWhole(state: State, id: number): void {
  const map = state.instanceMap[id];
  const layout = state.selectionAt[id]?.twins.find(
    (twin) => state.kind[map[twin]] === OBJECT,
  );
  if (layout === undefined) return;
  const slot = state.slot[id];
  const source = state.stored[slot];
  setStored(
    state,
    slot,
    keepOwnKeys(state, map[layout], source, () => false),
  );
}
