/**
 * Snapshot structured engine values, preserving encounter order and, with `identity`, the object labels an observer
 * reads: handed-out objects and handler contexts. Internal values use encodeReplayStructure.
 * @param value - One reading, decision, or diagnostic payload
 * @param identity - Optional allocation labels local to the replay
 * @param seen - References already expanded in this snapshot
 * @param isOpaque - Objects encoded by their label alone, such as field nodes reached from a payload
 * @returns Plain comparison data; stacks and callable implementations are external to this trace
 */
export function encodeReplayData(
  value: unknown,
  identity?: (value: object) => number,
  seen = new Map<object, number>(),
  isOpaque?: (value: object) => boolean,
): unknown {
  if (typeof value === 'symbol') return ['symbol', value.description];
  if ((typeof value !== 'object' && typeof value !== 'function') || value === null)
    return value;
  const prior = seen.get(value);
  if (prior !== undefined) return ['ref', prior];
  const id = identity?.(value) ?? seen.size;
  seen.set(value, id);
  if (typeof value === 'function') return ['callable', id];
  if (isOpaque?.(value)) return ['opaque', id];
  const encode = (item: unknown) => encodeReplayData(item, identity, seen, isOpaque);
  if (value instanceof Map)
    return [
      'map',
      id,
      [...value].map(([key, item]) => [encode(key), encode(item)]),
      encode(Reflect.get(value, 'origins')),
    ];
  if (value instanceof Set) return ['set', id, [...value].map(encode)];
  const entries = Object.entries(value).map(([key, item]) => [
    key,
    encode(item),
  ]);
  if (value instanceof Error)
    return ['error', id, value.name, value.message, entries];
  return Array.isArray(value)
    ? ['array', id, value.length, entries]
    : ['object', id, entries];
}
