import type { Form } from '../../../../structures/state/types/form';

/**
 * A copy of an array's item list taken before a whole install reassigns it, for `notifyItems` to compare occupants;
 * no copy when no position cell watches the array, so an unwatched array pays nothing.
 * @param form - The form; read only.
 * @param array - An array occurrence with an item template.
 * @returns The current item list copied, or undefined when the array has no `watch`.
 */
export function readWatchedItems(form: Form, array: number): readonly number[] | undefined {
  return form.watch[array] === undefined ? undefined : form.items[array]!.slice();
}
