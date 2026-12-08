import { EMPTY_ARRAY, EMPTY_OBJECT } from '@winglet/common-utils/constant';
import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import { sameModelValue } from '../../../../settle/utils/readings/sameModelValue';

import { createReplayModelValues } from './createReplayModelValues';
import type { ReplayBoundaryIdentity } from './recordReplayBoundaryIdentity';
import { readReplayEngineContainer } from './readReplayEngineContainer';
import type { ReplayModelValueAudit } from './types/ReplayModelValueAudit';
import type { ReplayScene } from './types';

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
 * the input schema and the blueprint before mounting. Class 4 is the caller's context, and class 1 is
 * identified by caller data and producer references. Class 3 is every object reachable from a reading's
 * `effectiveSchema`, its `.schema` included, allowed before the channels are collected. Every function in the
 * scene's schema is wrapped so its arguments are walked; every node is subscribed at creation so each raw payload is
 * walked. Node properties are walked deeply, `__runtime__` included except its `settlementState`; other
 * nodes are walked as nodes, not through a property.
 * @param scene - The replay scene to judge
 * @param collectProvenance - Whether to retain evidence of producer returns, exemptions and shared constants
 * @returns The scene to replay, with wrapped functions, and the judge's hooks
 */
export function createTaintJudge(scene: ReplayScene, collectProvenance?: true) {
  const audit: ReplayModelValueAudit | undefined = collectProvenance
    ? { returns: {}, anchors: {}, exemptions: [], containers: [], constants: [], nonPlainLeaves: [], rejectedLeaves: [] } : undefined;
  const modelValues = createReplayModelValues(audit);
  const allowed = new WeakSet<object>();
  const registeredBoundaryIdentities = new WeakSet<object>();
  const handlerArguments: unknown[][] = [];
  const reports: unknown[] = [];
  const payloads: unknown[] = [];
  const internals: (readonly [string, object | undefined])[] = [];
  const origins = new WeakMap<object, string>();
  const nodes: object[] = [];
  const crossings: TaintCrossing[] = [];
  let step = 0;
  /** The caller context from mount or the last request that changed its value. */
  let callerContext: unknown = scene.context;
  /** Where a node hands out a context other than the caller's own object while the caller supplied one. */
  const contextMismatches: string[] = [];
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
  const validator = scene.validator;
  const judged: ReplayScene = {
    ...scene,
    schema: wrap(scene.schema),
    ...(validator && {
      // Validator hooks: every function the engine reads from the validator records its arguments.
      validator: new Proxy(validator, {
        get(target, key) {
          const member: unknown = Reflect.get(target, key);
          return typeof member === 'function'
            ? (...args: unknown[]) => { handlerArguments.push(args); return Reflect.apply(member, target, args); }
            : member;
        },
      }),
    }),
  };
  const allow = (value: unknown) => {
    if (!value || value === EMPTY_ARRAY ||
        (typeof value !== 'object' && typeof value !== 'function') || allowed.has(value)) return;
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
  modelValues.markCallerData(judged.value);
  // A context operation's value is the caller's context (class 4) as much as the mount's is.
  for (const operation of judged.operations ?? []) {
    if (operation.kind === 'context') allow(operation.value);
    else if ('value' in operation) modelValues.markCallerData(operation.value);
  }
  let isNode: (value: object) => boolean = () => false;
  const allowSchemas = (value: unknown, visited: WeakSet<object>) => {
    if (!value || typeof value !== 'object' || allowed.has(value) || visited.has(value) || isNode(value)) return;
    visited.add(value);
    if (value instanceof Map) for (const [key, item] of value) { allowSchemas(key, visited); allowSchemas(item, visited); }
    if (value instanceof Set) for (const item of value) allowSchemas(item, visited);
    for (const key of Reflect.ownKeys(value)) {
      const item: unknown = Reflect.get(value, key);
      if (key === 'effectiveSchema') allow(item);
      else allowSchemas(item, visited);
    }
  };
  const collect = (value: unknown, path: string, insideModel = false) => {
    if (!value || typeof value !== 'object' || allowed.has(value) || registeredBoundaryIdentities.has(value) || isNode(value)) return;
    const producer = modelValues.producers.get(value);
    if (producer && !audit && !modelValues.hasUnownedProducerLeaves()) return;
    const engineContainer = audit && !insideModel && readReplayEngineContainer(value, path);
    if (producer && audit && engineContainer) audit.containers.push({ producer, origin: path });
    if (origins.has(value)) return;
    origins.set(value, path);
    const childIsModel = insideModel || (!!producer && !engineContainer);
    // A collection's entries, then its own properties: a subclass keeps its internals there.
    if (value instanceof Map) {
      let index = 0;
      for (const [key, item] of value) {
        collect(key, `${path}{key ${index}}`, childIsModel);
        collect(item, `${path}{${String(key)}}`, childIsModel);
        index++;
      }
    }
    if (value instanceof Set) {
      let index = 0;
      for (const item of value) collect(item, `${path}{${index++}}`, childIsModel);
    }
    for (const key of Reflect.ownKeys(value)) {
      const name = String(key);
      if (name === 'effectiveSchema') continue;
      collect(Reflect.get(value, key), `${path}.${name}`, childIsModel);
    }
  };
  const walk = (value: unknown, holder: string, seen: WeakSet<object>) => {
    if (!value || typeof value !== 'object' || allowed.has(value) || registeredBoundaryIdentities.has(value) || isNode(value)) return;
    // A crossing is recorded at every holder that reaches it, so the report does not depend on walk order.
    const origin = origins.get(value);
    const producer = modelValues.producers.get(value);
    if (producer) {
      if (audit) audit.exemptions.push({ step, holder, origin, producer });
      if (!modelValues.hasUnownedProducerLeaves() || (!isArray(value) && !isPlainObject(value))) return;
    }
    if (!producer && origin !== undefined) {
      const crossing = { step, holder, origin };
      if (audit && (value === EMPTY_OBJECT || value === EMPTY_ARRAY))
        audit.constants.push({ ...crossing, constant: value === EMPTY_OBJECT ? 'EMPTY_OBJECT' : 'EMPTY_ARRAY' });
      crossings.push(crossing);
      return;
    }
    if (seen.has(value)) return;
    seen.add(value);
    if (value instanceof Map) for (const [key, item] of value) { walk(key, `${holder}{key}`, seen); walk(item, `${holder}{${String(key)}}`, seen); }
    if (value instanceof Set) for (const item of value) walk(item, `${holder}{}`, seen);
    for (const key of Reflect.ownKeys(value)) walk(Reflect.get(value, key), `${holder}.${String(key)}`, seen);
  };
  /**
   * Walk a node's runtime except `settlementState`: that is the engine's own holder of the views the judge
   * collects (baseline, diagnostic, sources, checkpoints), so every object in it is internal by construction.
   * The runtime is not a member of the published FieldNode type; a consumer reaches it only by untyped access.
   * @param runtime - The node's `__runtime__`
   * @param holder - Its path
   * @param seen - Objects already walked in this step
   */
  const walkRuntime = (runtime: unknown, holder: string, seen: WeakSet<object>) => {
    if (!runtime || typeof runtime !== 'object' || seen.has(runtime)) return;
    seen.add(runtime);
    for (const key of Reflect.ownKeys(runtime))
      if (key !== 'settlementState') walk(Reflect.get(runtime, key), `${holder}.${String(key)}`, seen);
  };
  return {
    scene: judged,
    modelValue: modelValues.markProduced,
    /** Register an authored template or the exact engine context accepted in place of absent input. */
    boundaryIdentity(role: ReplayBoundaryIdentity, value: object) {
      registeredBoundaryIdentities.add(value);
      if (role === 'empty context' && callerContext === undefined) callerContext = value;
    },
    modelValueAudit: audit,
    internals,
    crossings,
    contextMismatches,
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
    /** @param args - The arguments of a compiled string control or of the handler it returned */
    handlerCall(args: unknown[]) { handlerArguments.push(args); },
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
      const operation = step > 0 ? scene.operations?.[step - 1] : undefined;
      if (operation?.kind === 'context' && !sameModelValue(operation.value, callerContext))
        callerContext = operation.value;
      const seen = new WeakSet<object>();
      for (const node of nodes) {
        const path = String(Reflect.get(node, 'path'));
        if (callerContext !== undefined) {
          const runtime: unknown = Reflect.get(node, '__runtime__');
          const handed: [string, unknown][] = [['context', Reflect.get(node, 'context')]];
          if (runtime && typeof runtime === 'object') {
            handed.push(['__runtime__.context', Reflect.get(runtime, 'context')]);
            if (Reflect.has(runtime, 'deliveredContext')) handed.push(['__runtime__.deliveredContext', Reflect.get(runtime, 'deliveredContext')]);
          }
          for (const [key, value] of handed)
            if (value !== callerContext) contextMismatches.push(`step ${step} node ${path} ${key}`);
        }
        for (const key of Reflect.ownKeys(node))
          if (key === '__runtime__') walkRuntime(Reflect.get(node, key), `node ${path} __runtime__`, seen);
          else walk(Reflect.get(node, key), `node ${path} ${String(key)}`, seen);
      }
      payloads.splice(0).forEach((event, index) => walk(event, `payload ${index}`, seen));
      reports.splice(0).forEach((record, index) => walk(record, `report ${index}`, seen));
      handlerArguments.splice(0).forEach((args, index) => walk(args, `handler ${index}`, seen));
      step++;
    },
  };
}
