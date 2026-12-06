import { types } from 'node:util';

/** Model-value properties of a reading (rule M1 excludes them from the freeze); `layoutSource` is a split field's raw source value. */
const modelValueKeys = new Set(['value', 'localOutput', 'output', 'layoutSource']);

/**
 * Freeze an array or plain object and every array and plain object below it. Maps, sets, class instances (pages,
 * cursors) and proxies (a local reading's per-view `context`, whose handler refuses `preventExtensions`) are left
 * alone, and are not entered.
 * @param value - The container to freeze
 * @param count - Counts what is left alone, by kind
 * @param skip - Property names whose values are model values and stay writable
 */
function freezeContainers(
  value: unknown, count: ProxyFreezeCount, skip: (key: string, holder: object) => boolean = () => false,
): void {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) return;
  if (types.isProxy(value)) { count.behind.proxy = (count.behind.proxy ?? 0) + 1; return; }
  const prototype: unknown = Object.getPrototypeOf(value);
  if (!Array.isArray(value) && prototype !== Object.prototype && prototype !== null) {
    const kind = value instanceof Map ? 'Map' : value instanceof Set ? 'Set' : 'class instance';
    count.behind[kind] = (count.behind[kind] ?? 0) + 1;
    return;
  }
  Object.freeze(value);
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key === 'string' && skip(key, value)) continue;
    freezeContainers(Reflect.get(value, key), count, skip);
  }
}

/** Model values (`parentValue`, `rootValue`) and the caller's own context (`context`) inside a reading's context. */
const contextExemptKeys = new Set(['parentValue', 'rootValue', 'context']);

/** What the freeze met at proxies: a local reading's per-view `context` is left alone. */
export interface ProxyFreezeCount {
  /** Proxies left unfrozen. */
  proxies: number;
  /** Per key: object properties a proxy returns anew on each read (per-read objects). */
  readonly perRead: Record<string, number>;
  /** Per key: object properties a proxy returns as the same object, frozen through it. */
  readonly frozen: Record<string, number>;
  /** Object properties a proxy returns as the same object that could not be frozen: `key` and the object's kind. */
  readonly unfrozen: string[];
  /** Containers the freeze left alone below a reading or a channel value, by kind: proxy, Map, Set, class instance. */
  readonly behind: Record<string, number>;
  /** Readings a view hands out as proxies, frozen through the proxy with `context` left configurable. */
  readingProxies: number;
  /** Object `layoutSource` values met on sealed readings, which must stay writable. */
  readonly layoutSources: object[];
}

/**
 * Check what a proxied context returns: every object property other than model values and the caller's context is
 * either a new object on each read or frozen here, through the value the proxy returns.
 * @param proxy - A reading's per-view context
 * @param count - Accumulates the result
 */
function freezeThroughProxy(proxy: object, count: ProxyFreezeCount): void {
  count.proxies++;
  for (const key of Reflect.ownKeys(proxy)) {
    if (typeof key === 'string' && contextExemptKeys.has(key)) continue;
    const first: unknown = Reflect.get(proxy, key);
    if (!first || typeof first !== 'object') continue;
    const name = String(key);
    if (Reflect.get(proxy, key) !== first) { count.perRead[name] = (count.perRead[name] ?? 0) + 1; continue; }
    freezeContainers(first, count);
    if (Object.isFrozen(first)) count.frozen[name] = (count.frozen[name] ?? 0) + 1;
    else count.unfrozen.push(`${String(key)}: ${types.isProxy(first) ? 'proxy' : Object.prototype.toString.call(first)}`);
  }
}

/**
 * Rule M1's check: freeze every array and plain object reached through a published reading's container properties
 * and through the `loadTypes` and `terminalSources` values of a sealed view, so a later write throws. Model values
 * (`value`, `localOutput`, `output`, `layoutSource`, `settings.default`, `terminalSource.value`) stay writable. A proxy is left alone
 * as pages, cursors and maps are: a reading's context is per view (design section 4).
 * @param view - A view as its Solve seals it
 * @param count - Accumulates what the freeze met at proxies
 */
export function freezeSealedView(view: {
  readonly fields: ReadonlyMap<unknown, object>;
  readonly loadTypes?: ReadonlyMap<unknown, unknown>;
  readonly terminalSources?: ReadonlyMap<unknown, unknown>;
}, count: ProxyFreezeCount): void {
  for (const reading of view.fields.values())
    for (const key of Reflect.ownKeys(reading)) {
      if (typeof key === 'string' && modelValueKeys.has(key)) {
        const source: unknown = key === 'layoutSource' ? Reflect.get(reading, key) : undefined;
        if (source && typeof source === 'object') count.layoutSources.push(source);
        continue;
      }
      const container: unknown = Reflect.get(reading, key);
      if (container && typeof container === 'object' && types.isProxy(container)) { freezeThroughProxy(container, count); continue; }
      if (key === 'settings') freezeContainers(container, count, (name, holder) => name === 'default' && holder === container);
      else if (key === 'terminalSource') freezeContainers(container, count, (name) => name === 'value');
      else if (key === 'context')
        freezeContainers(container, count, (name, holder) => holder === container && contextExemptKeys.has(name));
      else freezeContainers(container, count);
    }
  // The reading itself, after its containers: a write to it after its seal throws too.
  for (const reading of view.fields.values())
    if (types.isProxy(reading)) { count.readingProxies++; freezeReadingProxy(reading); }
    else Object.freeze(reading);
  for (const types of view.loadTypes?.values() ?? []) freezeContainers(types, count);
  for (const source of view.terminalSources?.values() ?? []) freezeContainers(source, count, (name) => name === 'value');
}

/**
 * Freeze a reading the view hands out as a proxy (CheckpointReadings), through the proxy, which has only a `get`
 * trap and so forwards the rest to the reading. Every data property becomes non-writable and non-configurable except
 * `context`, which stays configurable (still non-writable): the trap answers `context` with a per-view object, and a
 * proxy may not do that for a non-configurable, non-writable property. An assignment to any property still throws.
 * @param reading - The proxied reading
 */
function freezeReadingProxy(reading: object): void {
  Object.preventExtensions(reading);
  for (const key of Reflect.ownKeys(reading)) {
    const descriptor = Reflect.getOwnPropertyDescriptor(reading, key);
    if (!descriptor || !('value' in descriptor)) continue;
    if (!Reflect.defineProperty(reading, key, key === 'context' ? { writable: false } : { writable: false, configurable: false }))
      throw new Error(`Reading property ${String(key)} cannot be frozen through its proxy`);
  }
}
