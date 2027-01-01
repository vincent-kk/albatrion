import { isArray } from '@winglet/common-utils/filter';

import { OBJECT } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { createContainers } from '../../../../utils/install/createContainers';
import { installAt } from '../../../../utils/install/installAt';
import { setObjectSource } from '../../../../utils/install/setObjectSource';
import type { NodeEdit } from '../../../types/proposal';

/**
 * Let the container a wave made on the way of a write stand, also when every write below it is void or clears. An object
 * starts without a key and leaves its fields as they are, so none of them has to be looked at.
 * @param state - The state in the reaction phase; journals the source, or parks the object of a hidden address.
 * @param id - The field.
 * @param container - What it starts as.
 * @returns False when the value read whole that stands there is protected, which keeps out everything below it.
 */
export function installMade(
  state: State,
  id: number,
  container: Extract<NodeEdit, { form: 'made' }>['container'],
): boolean {
  const slot = state.slot[id];
  if (state.live[id] && state.heldAt[slot] === state.operation) return false;
  if (isArray(container) || (state.live[id] && state.kind[id] !== OBJECT)) {
    installAt(state, id, container, 'rule');
    return true;
  }
  createContainers(state, id);
  if (state.live[id]) setObjectSource(state, id, container);
  else state.work.parkedValues.set(slot, { value: container, isPartial: true });
  return true;
}
