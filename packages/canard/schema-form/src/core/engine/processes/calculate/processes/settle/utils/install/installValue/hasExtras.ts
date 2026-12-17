/**
 * Whether an object write rebuilds the object's extras (MODEL line 280: a whole write replaces the extras): the object
 * had extras before, or the written record has a defined key the object does not declare.
 * @param extrasList - The object slot's listed extras before the write (`state.extrasList[at]`), null when none.
 * @param childByKey - The object's declared children by key.
 * @param record - The written record (empty for a non-object).
 * @returns Whether the object had or now has extras.
 */
export function hasExtras(
  extrasList: readonly [string, unknown][] | null,
  childByKey: ReadonlyMap<string, unknown>,
  record: Readonly<Record<string, unknown>>,
): boolean {
  let extra = extrasList !== null;
  if (!extra)
    for (const key in record)
      if (!childByKey.has(key) && record[key] !== undefined) extra = true;
  return extra;
}
