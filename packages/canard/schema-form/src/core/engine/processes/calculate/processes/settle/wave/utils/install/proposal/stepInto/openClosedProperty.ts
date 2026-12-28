import type { State } from '../../../../../../../structures/state/types/state';
import { expandPropertyRegion } from '../../../../../utils/instances/expandPropertyRegion';
import { isBelowHeldNull } from '../../isBelowHeldNull';

/**
 * Open a recursive property a write passes, so that the names it declares have their fields before one of them is asked.
 * Below a null the input is to keep, the write changes nothing, and nothing opens.
 * @param state - The form as the wave found it; journals the opened property.
 * @param id - The object the write goes on in.
 */
export function openClosedProperty(state: State, id: number): void {
  const isClosed = state.template[id].propertyRegions?.has(state.local[id]);
  if (isClosed && !isBelowHeldNull(state, id)) expandPropertyRegion(state, id);
}
