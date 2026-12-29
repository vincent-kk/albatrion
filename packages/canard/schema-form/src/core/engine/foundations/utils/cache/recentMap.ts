/**
 * A map that forgets what was not used lately. The entries used last are always there, as many as the limit, and it never holds
 * more than twice as many: a full map becomes the earlier one, and what is found there moves to the latest.
 */
export interface RecentMap<Key, Value> {
  /** How many of the entries used last it keeps for certain. */
  readonly limit: number;
  /** The entries used since the last change of maps. */
  latest: Map<Key, Value>;
  /** Those used before, once there are any. */
  earlier?: Map<Key, Value>;
}

/** Create an empty map. */
export const createRecentMap = <Key, Value>(
  limit: number,
): RecentMap<Key, Value> => ({ limit, latest: new Map() });

/** Read an entry, which makes it one of those used last. */
export function readRecent<Key, Value>(
  map: RecentMap<Key, Value>,
  key: Key,
): Value | undefined {
  const { latest, earlier } = map;
  const value = latest.get(key);
  if (value !== undefined || !earlier) return value;
  const kept = earlier.get(key);
  if (kept !== undefined) keepRecent(map, key, kept);
  return kept;
}

/** Keep an entry as the one used last. */
export function keepRecent<Key, Value>(
  map: RecentMap<Key, Value>,
  key: Key,
  value: Value,
): void {
  if (map.latest.size >= map.limit) {
    map.earlier = map.latest;
    map.latest = new Map();
  }
  map.latest.set(key, value);
}
