import type { ReplayScene } from './types';

/** Property names whose values are model values (class 1) wherever they occur. */
const modelValueKeys = new Set(['value', 'localOutput', 'output', 'parentValue', 'rootValue', 'arrayResult']);

/**
 * Whether `holder[key]` is a model value (class 1): the caller's data and the engine's product. Besides
 * `modelValueKeys`, that is `settings.default`, a split source's raw `object` container, and a load's raw
 * `defaults`.
 * @param holder - The object holding the property
 * @param key - Its name
 * @param path - The internal path of the holder
 * @returns True when the value is not collected as taint
 */
const isModelValue = (holder: object, key: string, path: string) =>
  modelValueKeys.has(key) ||
  (key === 'default' && path.endsWith('.settings')) ||
  (key === 'object' && Reflect.get(holder, 'rawContainer') === 'object') ||
  (key === 'defaults' && Reflect.has(holder, 'scopes'));

/** One handed-out object that is also reachable from the view, solved or outcome channels. */
export interface TaintCrossing {
  /** Replay step: 0 after mount, then one per operation. */
  readonly step: number;
  /** Where the consumer holds it: `node <path> <key>…`, `payload <path>…`, `report …` or `handler <n> …`. */
  readonly holder: string;
  /** The first internal path that reached the same object. */
  readonly origin: string;
}

/**
 * The taint judge of rule B1: only model values, authored objects, effective schemas and the caller's own context
 * may reach a consumer from the view, solved and outcome channels. Authored objects (class 2) are collected from
 * the input schema and the blueprint before mounting, and the caller's context (class 4) and data from the scene;
 * class 1 is excluded by property (isModelValue); class 3 is every object reachable from a reading's
 * `effectiveSchema`, its `.schema` included, allowed before the channels are collected. Every function in the
 * scene's schema is wrapped so its arguments are walked; every node is subscribed at creation so each raw payload is
 * walked. Node properties are walked deeply except `__runtime__`, the engine's own container of the views; other
 * nodes are walked as nodes, not through a property.
 * @param scene - The replay scene to judge
 * @returns The scene to replay, with wrapped functions, and the judge's hooks
 */
export function createTaintJudge(scene: ReplayScene) {
  const allowed = new WeakSet<object>();
  const handlerArguments: unknown[][] = [];
  const reports: unknown[] = [];
  const payloads: unknown[] = [];
  const internals: (readonly [string, object | undefined])[] = [];
  const origins = new WeakMap<object, string>();
  const nodes: object[] = [];
  const crossings: TaintCrossing[] = [];
  let step = 0;
  const copies = new Map<object, unknown>();
  function wrap<T>(value: T): T;
  function wrap(value: unknown): unknown {
    if (typeof value === 'function') {
      const known = copies.get(value);
      if (known) return known;
      const wrapped = function (this: unknown, ...args: unknown[]): unknown {
        handlerArguments.push(args);
        return Reflect.apply(value, this, args);
      };
      copies.set(value, wrapped);
      return wrapped;
    }
    if (!value || typeof value !== 'object') return value;
    const known = copies.get(value);
    if (known) return known;
    if (Array.isArray(value)) {
      const copy: unknown[] = [];
      copies.set(value, copy);
      for (const item of value) copy.push(wrap(item));
      return copy;
    }
    if (Object.getPrototypeOf(value) !== Object.prototype) return value;
    const copy: Record<string, unknown> = {};
    copies.set(value, copy);
    for (const [key, item] of Object.entries(value)) copy[key] = wrap(item);
    return copy;
  }
  const judged: ReplayScene = { ...scene, schema: wrap(scene.schema) };
  const allow = (value: unknown) => {
    if (!value || (typeof value !== 'object' && typeof value !== 'function') || allowed.has(value)) return;
    allowed.add(value);
    if (value instanceof Map) for (const [key, item] of value) { allow(key); allow(item); }
    else if (value instanceof Set) for (const item of value) allow(item);
    for (const key of Reflect.ownKeys(value)) {
      const descriptor = Reflect.getOwnPropertyDescriptor(value, key);
      if (descriptor && 'value' in descriptor) allow(descriptor.value);
    }
  };
  allow(judged.schema);
  allow(judged.context);
  allow(judged.value);
  let isNode: (value: object) => boolean = () => false;
  const allowSchemas = (value: unknown, visited: WeakSet<object>) => {
    if (!value || typeof value !== 'object' || allowed.has(value) || visited.has(value) || isNode(value)) return;
    visited.add(value);
    if (value instanceof Map) { for (const [key, item] of value) { allowSchemas(key, visited); allowSchemas(item, visited); } return; }
    if (value instanceof Set) { for (const item of value) allowSchemas(item, visited); return; }
    for (const key of Reflect.ownKeys(value)) {
      const item: unknown = Reflect.get(value, key);
      if (key === 'effectiveSchema') allow(item);
      else allowSchemas(item, visited);
    }
  };
  const collect = (value: unknown, path: string) => {
    if (!value || typeof value !== 'object' || allowed.has(value) || origins.has(value) || isNode(value)) return;
    origins.set(value, path);
    if (value instanceof Map) {
      let index = 0;
      for (const [key, item] of value) { collect(key, `${path}{key ${index}}`); collect(item, `${path}{${String(key)}}`); index++; }
      return;
    }
    if (value instanceof Set) { let index = 0; for (const item of value) collect(item, `${path}{${index++}}`); return; }
    for (const key of Reflect.ownKeys(value)) {
      const name = String(key);
      if (name === 'effectiveSchema' || isModelValue(value, name, path)) continue;
      collect(Reflect.get(value, key), `${path}.${name}`);
    }
  };
  const walk = (value: unknown, holder: string, seen: WeakSet<object>) => {
    if (!value || typeof value !== 'object' || allowed.has(value) || seen.has(value) || isNode(value)) return;
    seen.add(value);
    const origin = origins.get(value);
    if (origin !== undefined) { crossings.push({ step, holder, origin }); return; }
    if (value instanceof Map) { for (const [key, item] of value) { walk(key, `${holder}{key}`, seen); walk(item, `${holder}{${String(key)}}`, seen); } return; }
    if (value instanceof Set) { for (const item of value) walk(item, `${holder}{}`, seen); return; }
    for (const key of Reflect.ownKeys(value)) walk(Reflect.get(value, key), `${holder}.${String(key)}`, seen);
  };
  return {
    scene: judged,
    internals,
    crossings,
    /** Collect the blueprint (class 2) before mounting. @param root - The built, unmounted root node */
    beforeMount(root: object) {
      const runtime: unknown = Reflect.get(root, '__runtime__');
      allow(runtime && typeof runtime === 'object' ? Reflect.get(runtime, 'blueprint') : undefined);
    },
    /** Subscribe a node at its creation. @param node - The node the factory just created */
    created(node: { subscribe(listener: (event: unknown) => void): unknown }) {
      if (nodes.length === 0) isNode = (value) => value instanceof node.constructor;
      nodes.push(node);
      node.subscribe((event) => { payloads.push(event); });
    },
    /** @param record - A raw report record as the error reporter receives it */
    report(record: unknown) { reports.push(record); },
    /**
     * Collect the internal channels observed so far and walk everything handed out in this step: every node ever
     * created, since a consumer may hold one after it leaves the tree.
     */
    check() {
      const fresh = internals.splice(0);
      const visited = new WeakSet<object>();
      for (const [, internal] of fresh) allowSchemas(internal, visited);
      for (const [label, internal] of fresh) collect(internal, `step ${step} ${label}`);
      const seen = new WeakSet<object>();
      for (const node of nodes) {
        const path = String(Reflect.get(node, 'path'));
        for (const key of Reflect.ownKeys(node))
          if (key !== '__runtime__') walk(Reflect.get(node, key), `node ${path} ${String(key)}`, seen);
      }
      payloads.splice(0).forEach((event, index) => walk(event, `payload ${index}`, seen));
      reports.splice(0).forEach((record, index) => walk(record, `report ${index}`, seen));
      handlerArguments.splice(0).forEach((args, index) => walk(args, `handler ${index}`, seen));
      step++;
    },
  };
}
