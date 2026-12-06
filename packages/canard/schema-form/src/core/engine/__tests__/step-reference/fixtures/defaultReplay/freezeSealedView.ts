import { types } from 'node:util';

/** Model-value properties of a reading (rule M1 excludes them from the freeze). */
const modelValueKeys = new Set(['value', 'localOutput', 'output']);

/**
 * Freeze an array or plain object and every array and plain object below it. Maps, sets, class instances (pages,
 * cursors) and proxies (a local reading's per-view `context`, whose handler refuses `preventExtensions`) are left
 * alone, and are not entered.
 * @param value - The container to freeze
 * @param skip - Property names whose values are model values and stay writable
 */
function freezeContainers(value: unknown, skip: (key: string, holder: object) => boolean = () => false): void {
  if (!value || typeof value !== 'object' || Object.isFrozen(value) || types.isProxy(value)) return;
  const prototype: unknown = Object.getPrototypeOf(value);
  if (!Array.isArray(value) && prototype !== Object.prototype && prototype !== null) return;
  Object.freeze(value);
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key === 'string' && skip(key, value)) continue;
    freezeContainers(Reflect.get(value, key), skip);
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
    freezeContainers(first);
    if (Object.isFrozen(first)) count.frozen[name] = (count.frozen[name] ?? 0) + 1;
    else count.unfrozen.push(`${String(key)}: ${types.isProxy(first) ? 'proxy' : Object.prototype.toString.call(first)}`);
  }
}

/**
 * Rule M1's check: freeze every array and plain object reached through a published reading's container properties
 * and through the `loadTypes` and `terminalSources` values of a sealed view, so a later write throws. Model values
 * (`value`, `localOutput`, `output`, `settings.default`, `terminalSource.value`) stay writable. A proxy is left alone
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
      if (typeof key === 'string' && modelValueKeys.has(key)) continue;
      const container: unknown = Reflect.get(reading, key);
      if (container && typeof container === 'object' && types.isProxy(container)) { freezeThroughProxy(container, count); continue; }
      if (key === 'settings') freezeContainers(container, (name, holder) => name === 'default' && holder === container);
      else if (key === 'terminalSource') freezeContainers(container, (name) => name === 'value');
      else freezeContainers(container);
    }
  for (const types of view.loadTypes?.values() ?? []) freezeContainers(types);
  for (const source of view.terminalSources?.values() ?? []) freezeContainers(source, (name) => name === 'value');
}
