/**
 * Record the fields a field waits on, in both directions of the waiting relation. `direct` holds an entry only for a
 * field that waits on some field; a field that waits on none has no entry and reads as the empty list.
 * @param direct - The waits of each field of P; `p`'s entry is replaced by `qs`, or removed when `qs` is empty.
 * @param into - The fields that wait on each field; `p` is added under every member of `qs`.
 * @param field - A field of P.
 * @param qs - The members of P that `p` waits on.
 */
export function linkWaits(
  direct: Map<number, readonly number[]>,
  into: Map<number, Set<number>>,
  field: number,
  qs: readonly number[],
): void {
  if (qs.length === 0) {
    direct.delete(field);
    return;
  }
  direct.set(field, qs);
  for (const waitedField of qs) {
    let waiters = into.get(waitedField);
    if (waiters === undefined) into.set(waitedField, (waiters = new Set()));
    waiters.add(field);
  }
}
