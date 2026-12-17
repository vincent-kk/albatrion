import type { Form } from '../../types/form';
import { findLiveTwin } from './findLiveTwin';

/**
 * Return the live field of a position or address, retaining its representative while inactive.
 * @param form - The mounted form.
 * @param id - An occurrence sharing the address.
 * @returns The live twin or the address's representative.
 */
export function resolveLiveItem(form: Form, id: number): number {
  if (!form.selectionAt[id]) return id;
  const live = findLiveTwin(form, id);
  return live < 0 ? form.slot[id] : live;
}
