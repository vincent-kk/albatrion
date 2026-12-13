/**
 * Record the fields a field waits on, in both directions of the waiting relation. `direct` holds an entry only for a
 * field that waits on some field; a field that waits on none has no entry and reads as the empty list.
 * @param direct - The waits of each field of P; `p`'s entry is replaced by `qs`, or removed when `qs` is empty.
 * @param into - The fields that wait on each field; `p` is added under every member of `qs`.
 * @param p - A field of P.
 * @param qs - The members of P that `p` waits on.
 */
export function linkWaits(
  direct: Map<number, readonly number[]>,
  into: Map<number, Set<number>>,
  p: number,
  qs: readonly number[],
): void {
  if (qs.length === 0) {
    direct.delete(p);
    return;
  }
  direct.set(p, qs);
  for (const q of qs) {
    let s = into.get(q);
    if (s === undefined) into.set(q, (s = new Set()));
    s.add(p);
  }
}
