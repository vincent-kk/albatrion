/**
 * Snapshot an engine value by structure alone: values, order and key sets, with no object label. Internal object
 * identity is not a contract of the engine, so a shared object is encoded in full at each place it is reached and an
 * equal copy encodes as the original does. A reference back to an object still being encoded is `['cycle', depth]`,
 * its distance up the stack of objects being encoded. The tuples keep encodeReplayData's shape with 0 in its label
 * slot, so readers of a channel's shape parse both. Use encodeReplayData where an observer reads identity.
 * @param value - One internal engine value: a reading part, a ledger, a load, flags, settings or default places
 * @param ancestors - The objects being encoded around this one, outermost first
 * @returns Plain comparison data; callable implementations are external to this trace
 */
export function encodeReplayStructure(value: unknown, ancestors: object[] = []): unknown {
  if (typeof value === 'symbol') return ['symbol', value.description];
  if ((typeof value !== 'object' && typeof value !== 'function') || value === null) return value;
  if (typeof value === 'function') return ['callable', 0];
  const depth = ancestors.lastIndexOf(value);
  if (depth !== -1) return ['cycle', ancestors.length - depth];
  ancestors.push(value);
  try {
    const encode = (item: unknown) => encodeReplayStructure(item, ancestors);
    if (value instanceof Map)
      return ['map', 0, [...value].map(([key, item]) => [encode(key), encode(item)]), encode(Reflect.get(value, 'origins'))];
    if (value instanceof Set) return ['set', 0, [...value].map(encode)];
    const entries = Object.entries(value).map(([key, item]) => [key, encode(item)]);
    if (value instanceof Error) return ['error', 0, value.name, value.message, entries];
    return Array.isArray(value) ? ['array', 0, value.length, entries] : ['object', 0, entries];
  } finally {
    ancestors.pop();
  }
}
