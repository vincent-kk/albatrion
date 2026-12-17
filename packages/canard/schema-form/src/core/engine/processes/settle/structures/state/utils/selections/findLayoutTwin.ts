import type { Form } from '../../types/form';
import { readLayoutCoordinate } from './readLayoutCoordinate';

/**
 * Find the twin supplying a particular storage layout at an address.
 * @param form - The mounted form.
 * @param id - One field at the address.
 * @param kind - The occurrence kind of the layout.
 * @returns The matching occurrence, or -1 if there is no such layout.
 */
export function findLayoutTwin(form: Form, id: number, kind: number): number {
  if (form.kind[id] === kind) return id;
  const choice = readLayoutCoordinate(form.template[id], form.local[id], kind);
  return choice < 0 ? -1 : form.instanceMap[id][choice];
}
