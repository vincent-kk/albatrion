import type { Form } from '../../../../../structures/state/types/form';
import { findLiveChild } from '../../../../../structures/state/utils/address/findLiveChild';

/**
 * Mark only live children whose requiredness changed with an object's selection.
 * @param form - The form currently solving.
 * @param owner - The object occurrence, if it offers named children.
 * @param previous - Names previously required.
 * @param next - Names currently required.
 */
export function updateSelectedRequired(form: Form, owner: number, previous: readonly string[], next: readonly string[]): void {
  if (previous === next || !form.template[owner].childByKey[form.local[owner]]) return;
  for (const name of new Set([...previous, ...next])) {
    if (previous.includes(name) === next.includes(name)) continue;
    const child = findLiveChild(form, owner, name);
    if (child >= 0) form.readingCandidates?.add(child);
  }
}
