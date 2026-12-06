import { readReplaySlots } from './readReplaySlots';
import type { ReplayReferences } from './ReplayReferences';

/** A property path and its comparable value. */
export type ReplayProperties = readonly (readonly [string, unknown])[];

/**
 * Capture own channels under replayExemptions.md, by structure: values, order and key sets. No object label is
 * kept, because internal object identity is not a contract of the engine: a shared object is encoded in full at each
 * place it is reached, a cycle is encoded as `['cycle', ancestorDepth]` against the active-ancestor stack, and an
 * encoding that closes no cycle above its own object is memoized. Authored functions keep their labels (an author
 * receives them back unchanged); compiled functions keep their reference partition.
 * @param owner - Solved view, published reading set, or returned outcome
 * @param authored - Labels of shared functions reachable in the authored scene
 * @param compiled - Labels of functions allocated during this mounted replay
 * @param references - Slot queries for the mounted replay
 * @returns Every own key, including accessors and explicitly undefined entries
 */
export function captureReplayProperties(
  owner: object,
  authored: WeakMap<object, number>,
  compiled: Map<object, number>,
  references: ReplayReferences,
): ReplayProperties {
  const active: object[] = [];
  const memo = new Map<object, unknown>();
  let lowestReached = Infinity;
  const symbols = new Map<symbol, number>();
  const symbolLabel = (symbol: symbol) => {
    const label = symbols.get(symbol) ?? symbols.size;
    symbols.set(symbol, label);
    return `${symbol.description}#${label}`;
  };
  const read = (target: object, key: PropertyKey) => {
    const value = Reflect.get(target, key);
    if (key === 'slot' && typeof value === 'string') references.slots.add(value);
    if (key === 'instancesBySlot') {
      const lookup = readReplaySlots(target, value, references.slots);
      if (lookup && value && typeof value === 'object')
        return `slot lookup ${references.lookups.push(lookup) - 1}`;
    }
    return value;
  };
  const keys = (target: object) =>
    Reflect.ownKeys(target).sort((left, right) => {
      const a = String(left);
      const b = String(right);
      return a < b ? -1 : a > b ? 1 : 0;
    });
  const keyLabel = (key: PropertyKey) =>
    typeof key === 'symbol' ? `symbol:${symbolLabel(key)}` : `string:${key}`;
  const encodePairs = (target: object, omitted?: PropertyKey): ReplayProperties =>
    keys(target)
      .filter((key) => key !== omitted)
      .map((key) => [keyLabel(key), encode(read(target, key))]);
  const encode = (value: unknown): unknown => {
    if (typeof value === 'function') {
      const id = authored.get(value);
      if (id !== undefined) return ['authored', id];
      const existing = compiled.get(value);
      const label = existing ?? compiled.size;
      if (existing === undefined) compiled.set(value, label);
      return ['callable', label];
    }
    if (value === undefined) return ['undefined'];
    if (typeof value === 'symbol') return ['symbol', symbolLabel(value)];
    if (typeof value === 'bigint') return ['bigint', String(value)];
    if (typeof value === 'number' && (!Number.isFinite(value) || Object.is(value, -0)))
      return ['number', Object.is(value, -0) ? '-0' : String(value)];
    if (typeof value !== 'object' || value === null) return value;
    return encodeStructural(value);
  };
  const encodeStructural = (value: object): unknown => {
    const ancestor = active.indexOf(value);
    if (ancestor >= 0) {
      lowestReached = Math.min(lowestReached, ancestor);
      return ['cycle', active.length - ancestor];
    }
    if (memo.has(value)) return memo.get(value);
    const outer = lowestReached;
    lowestReached = Infinity;
    const depth = active.push(value) - 1;
    const encoded = encodeObject(value);
    active.pop();
    if (lowestReached >= depth) memo.set(value, encoded);
    lowestReached = Math.min(outer, lowestReached);
    return encoded;
  };
  const encodeObject = (value: object): unknown => {
    if (value instanceof Map || value instanceof Set) {
      const native = Object.getPrototypeOf(value) ===
        (value instanceof Map ? Map.prototype : Set.prototype);
      const entries = value instanceof Map
        ? [...value].map(([key, item]) => [
            encode(key),
            encode(item),
            encode(value.get(key)),
          ])
        : [...value].map(encode);
      return [value instanceof Map ? 'map' : 'set', value.size, entries,
        native ? encodePairs(value) : []];
    }
    if (value instanceof Error)
      return ['error', value.name, value.message, encodePairs(value, 'stack')];
    if (value instanceof Date) return ['date', encode(value.getTime()), encodePairs(value)];
    if (value instanceof RegExp) return ['regexp', value.source, value.flags, encodePairs(value)];
    const kind = Array.isArray(value) ? 'array'
      : Object.getPrototypeOf(value) === null ? 'dictionary' : 'object';
    return [kind, encodePairs(value)];
  };
  return keys(owner).map((key) => [
    keyLabel(key),
    JSON.stringify(encode(read(owner, key))),
  ]);
}
