import type { Form } from '../../../../structures/state/types/form';

/**
 * Resolve the occurrences that may supply a read of one enclosing address.
 * @param form - The mounted form.
 * @param read - An enclosing occurrence the template reads.
 * @returns The read's candidate occurrences, or the original single coordinate.
 */
export function readExternalTargets(form: Form, read: number): readonly number[] {
  const local = form.local[read];
  const plan = form.template[read].selections?.get(local);
  if (!plan || plan.occurrence === local) return [read];
  const map = form.instanceMap[read];
  return plan.twins.map((twin) => map[twin]);
}
