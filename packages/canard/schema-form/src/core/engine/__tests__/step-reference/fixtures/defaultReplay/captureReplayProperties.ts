import { readReplaySlots } from './readReplaySlots';
import type { ReplayReferences } from './ReplayReferences';

/** A property path and its comparable value. */
export type ReplayProperties = readonly (readonly [string, unknown])[];

/**
 * How a capture encodes objects. `labelled` keeps the alias graph: every object carries a label shared across the
 * captures of one replay. `structural` keeps values, order and key sets only, for the three compareProperties
 * calls of compareDefaultReplay.ts (view, solved, outcome), the one weakening the owner approved.
 */
export type ReplayCaptureMode = 'labelled' | 'structural';

/**
 * Capture own channels under replayExemptions.md.
 * In `structural` mode no object label is kept: a shared object is encoded in full at each place it is reached, a
 * cycle is encoded as `['cycle', ancestorDepth]` against the active-ancestor stack, and an encoding that closes no
 * cycle above its own object is memoized. Function labels stay in both modes. Structural mode still registers every
 * object's label in `references.objects`, in the order labelled mode would, so a later labelled capture numbers
 * objects as it did before the structural mode existed.
 * @param owner - Solved view, published reading set, or returned outcome
 * @param authored - Labels of shared functions reachable in the authored scene
 * @param compiled - Labels of functions allocated during this mounted replay
 * @param references - Shared labels and slot queries for the mounted replay
 * @param mode - `labelled` for every caller except the three compareProperties channels
 * @returns Every own key, including accessors and explicitly undefined entries
 */
export function captureReplayProperties(
  owner: object,
  authored: WeakMap<object, number>,
  compiled: Map<object, number>,
  references: ReplayReferences,
  mode: ReplayCaptureMode,
): ReplayProperties {
  const capture = references.nextCapture++;
  const seen = new Map<object, string>();
  const active: object[] = [];
  const memo = new Map<object, unknown>();
  let lowestReached = Infinity;
  const symbols = new Map<symbol, number>();
  const labelObject = (value: object, candidate: string) => {
    const label = references.objects.get(value) ?? candidate;
    references.objects.set(value, label);
    return label;
  };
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
      if (lookup && value && typeof value === 'object') {
        const ordinal = references.lookups.push(lookup) - 1;
        const label = labelObject(value, `${capture}.slot${ordinal}`);
        return mode === 'structural' ? `slot lookup ${ordinal}` : `slot lookup ${ordinal} of ${label}`;
      }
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
    return mode === 'structural' ? encodeStructural(value) : encodeLabelled(value);
  };
  const encodeLabelled = (value: object): unknown => {
    const prior = seen.get(value);
    if (prior !== undefined) return ['ref', prior];
    const id = labelObject(value, `${capture}.${seen.size}`);
    seen.set(value, id);
    return encodeObject(value, [id]);
  };
  const encodeStructural = (value: object): unknown => {
    const ancestor = active.indexOf(value);
    if (ancestor >= 0) {
      lowestReached = Math.min(lowestReached, ancestor);
      return ['cycle', active.length - ancestor];
    }
    if (memo.has(value)) return memo.get(value);
    if (!seen.has(value)) seen.set(value, labelObject(value, `${capture}.${seen.size}`));
    const outer = lowestReached;
    lowestReached = Infinity;
    const depth = active.push(value) - 1;
    const encoded = encodeObject(value, []);
    active.pop();
    if (lowestReached >= depth) memo.set(value, encoded);
    lowestReached = Math.min(outer, lowestReached);
    return encoded;
  };
  const encodeObject = (value: object, id: readonly string[]): unknown => {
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
      return [value instanceof Map ? 'map' : 'set', ...id, value.size, entries,
        native ? encodePairs(value) : []];
    }
    if (value instanceof Error)
      return ['error', ...id, value.name, value.message, encodePairs(value, 'stack')];
    if (value instanceof Date) return ['date', ...id, encode(value.getTime()), encodePairs(value)];
    if (value instanceof RegExp) return ['regexp', ...id, value.source, value.flags, encodePairs(value)];
    const kind = Array.isArray(value) ? 'array'
      : Object.getPrototypeOf(value) === null ? 'dictionary' : 'object';
    return [kind, ...id, encodePairs(value)];
  };
  return keys(owner).map((key) => [
    keyLabel(key),
    JSON.stringify(encode(read(owner, key))),
  ]);
}
