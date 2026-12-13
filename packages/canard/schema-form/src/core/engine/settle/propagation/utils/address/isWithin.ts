import type { Form } from '../../types/form';

/**
 * Tell whether an occurrence is an ancestor-or-self of another.
 * @param form - The core state.
 * @param id - The occurrence tested.
 * @param ancestor - The occurrence that may hold it.
 * @returns Whether the occurrence is at or below the ancestor.
 */
export function isWithin(form: Form, id: number, ancestor: number): boolean {
  for (let at = id; at >= 0; at = form.parent[at]) if (at === ancestor) return true;
  return false;
}
