import type { FormReading } from '../../types/formReading';
import { readLayoutCoordinate } from './readLayoutCoordinate';

/**
 * Find the twin supplying a particular storage layout at an address.
 * @param state - The mounted state.
 * @param id - One field at the address.
 * @param kind - The occurrence kind of the layout.
 * @returns The matching occurrence, or -1 if there is no such layout.
 */
export function findLayoutTwin(state: FormReading, id: number, kind: number): number {
  if (state.kind[id] === kind) return id;
  const choice = readLayoutCoordinate(state.template[id], state.local[id], kind);
  return choice < 0 ? -1 : state.instanceMap[id][choice];
}
