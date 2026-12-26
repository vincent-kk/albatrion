import { isArray } from '@winglet/common-utils/filter';

import { ARRAY, OBJECT } from '../../../graph/constants/occurrenceKinds';
import type { FormReading } from '../../types/formReading';
import { findLayoutTwin } from './findLayoutTwin';

/**
 * Find the layout that holds the portions of the source stored at an address: the array layout for an array, the object
 * layout otherwise.
 * @param state - The state; read only.
 * @param id - An occurrence at the address.
 * @returns The occurrence of that layout, or `id` when the address has no such layout.
 */
export function findSourceLayout(state: FormReading, id: number): number {
  if (!state.template[id].selections?.has(state.local[id])) return id;
  const source = state.stored[state.slot[id]];
  const layout = findLayoutTwin(state, id, isArray(source) ? ARRAY : OBJECT);
  if (layout >= 0) return layout;
  const object = findLayoutTwin(state, id, OBJECT);
  return object >= 0 ? object : id;
}
