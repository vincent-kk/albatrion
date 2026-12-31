/** The keys of a group with their winning values. */
export type Entries = ReadonlyMap<string, unknown>;

/** Name a group by its keys and simple values, in any order. Its other values are compared by identity. */
export const nameEntries = (entries: Entries): string =>
  [...entries]
    .map(([key, value]) =>
      typeof value === 'object' ? key : key + '=' + String(value),
    )
    .sort()
    .join();
