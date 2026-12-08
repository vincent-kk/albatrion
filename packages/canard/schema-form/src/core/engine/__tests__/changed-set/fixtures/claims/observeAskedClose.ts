import { isDeepStrictEqual } from 'node:util';

import type { ProjectedField } from '../../../../settle/solve/types/projectedField';
import { layoutDrafts } from '../../../../settle/solve/utils/view/layoutDrafts';
import type { InstanceId } from '../../../../settle/types/address';
import type { FieldReading } from '../../../../settle/types/solvedState';
import type { CorpusScene } from '../corpus/types';
import type { ViewCall } from '../fullWalk/fullWalkProbe';
import { observeFullWalk } from '../fullWalk/observeFullWalk';
import { readPointer } from '../journal/observeJournal';
import {
  type PresenceStart,
  type PublishedTrees,
  keepPublishedTree,
  readPresenceStart,
} from './observePresence';

/** The term of design-s3-kept-and-close-2.md section 1 that first asks a lifetime. */
type AskedTerm = 'no-hold' | 'a' | 'b' | 'c';

/** One Solve of design-s3-kept-and-close-2.md runs 1 to 3, with a preceding view. */
export interface AskedSolve {
  /** Lifetimes of P: live in P's view or in `previouslyLiveInstances`. */
  readonly lifetimes: number;
  /** closeAsked: lifetimes asked. */
  readonly asked: number;
  /** Departed lifetimes by the term that first asks them. */
  readonly departedBy: Record<AskedTerm, number>;
  /** `#<l> <pointer> design <departed|present> frozen <departed|live> [<terms>]` where they differ. */
  readonly differences: string[];
  /** `#<l> <pointer> [<terms>]` for every lifetime of P the frozen walk does not keep live. */
  readonly departures: string[];
  /** Kept lifetimes (held and not asked), and how the frozen reading compares with the held one. */
  readonly kept: { readonly same: number; readonly equal: number; readonly differ: string[] };
  /** Lemma L: frozen departures under a reached live occurrence with an unrouted child, and each not asked by (a). */
  readonly lemma: { readonly checked: number; readonly exceptions: string[] };
  /** closeProbes: groups term (b) opens, and those with no opening ancestor. */
  readonly groups: number;
  readonly topGroups: number;
  /** Children of the projected tree the probe read to decide "no unrouted child" beyond the descent's own reads. */
  readonly childrenRead: number;
  /** Reached occurrences, and all occurrences of the published tree. */
  readonly reached: number;
  readonly occurrences: number;
  /** Run 2: unreached live occurrences checked against source.instance and P's occurrence, and exceptions. */
  readonly unreached: { checked: number; exceptions: string[] } | 'no P tree';
  /** Run 3: slot lookups of the product view walk, and those outside the visiting occurrence's slot or its parent's. */
  readonly lookups: { walk: number; after: Record<string, number>; exceptions: string[] };
}

/** A slot lookup made while a view call ran. */
interface Lookup {
  readonly slot: string;
  readonly frameCount: number;
  readonly caller: string;
  readonly answer: InstanceId | undefined;
}

const keyOf = (pointer: string, slot: string | undefined) =>
  `${pointer}|${slot ?? '?'}`;

/** Preorder occurrences of a published tree, each with the occurrence that lists it. */
function listOccurrences(
  root: ProjectedField,
): { field: ProjectedField; parent?: ProjectedField }[] {
  const out: { field: ProjectedField; parent?: ProjectedField }[] = [];
  const stack: { field: ProjectedField; parent?: ProjectedField }[] = [
    { field: root },
  ];
  while (stack.length > 0) {
    const entry = stack.pop()!;
    out.push(entry);
    const { children } = entry.field;
    for (let index = children.length - 1; index >= 0; index--)
      stack.push({ field: children[index], parent: entry.field });
  }
  return out;
}

/** Readings by pointer and slot; a second reading at one key is an error. */
function indexReadings(fields: Iterable<FieldReading>): Map<string, FieldReading> {
  const index = new Map<string, FieldReading>();
  for (const reading of fields) {
    const key = keyOf(readPointer(reading), reading.slot);
    if (index.has(key)) throw new Error(`two readings at ${key}`);
    index.set(key, reading);
  }
  return index;
}

const isContainer = (value: unknown) =>
  typeof value === 'object' && value !== null;

/** Name the function that called the slot lookup, from the stack: `probe`, `frozen <fn>` or `<fn>`. */
function readCaller(): string {
  const line = new Error().stack?.split('\n')[3] ?? '';
  if (line.includes('readTakenFrame')) return 'probe';
  const name =
    /at (?:new )?([\w$.<>]+) \(/.exec(line)?.[1]?.replace(/^Module\./, '') ??
    `anonymous in ${/([\w.]+\.ts)/.exec(line)?.[1] ?? line.trim()}`;
  return line.includes('/frozen/') ? `frozen ${name}` : name;
}

/**
 * Record every lookup of the layout's slot bindings while the view call runs; the patch is an own
 * member on the bindings object and is removed by the returned function.
 * @param call - A view call at its start
 * @returns The lookups, and the function that removes the patch
 * @throws Error when the layout has no slot bindings to observe
 */
function recordLookups(call: ViewCall): { lookups: Lookup[]; stop: () => void } {
  const bindings = layoutDrafts.get(call.solution)?.rows.bindings;
  if (!bindings) throw new Error('view call: the layout has no slot bindings');
  const original = bindings.get;
  const lookups: Lookup[] = [];
  Object.defineProperty(bindings, 'get', {
    configurable: true,
    value: (slot: string) => {
      const answer = original.call(bindings, slot);
      lookups.push({ slot, frameCount: call.frames.length, caller: readCaller(), answer });
      return answer;
    },
  });
  return { lookups, stop: () => Reflect.deleteProperty(bindings, 'get') };
}

/**
 * Runs 1 to 3 of design-s3-kept-and-close-2.md for one Solve, on the present engine. The lifetime of
 * a live occurrence is the frozen walk's reading at its pointer and slot. Reach is the design's:
 * the root is reached; a reached occurrence reaches every child when it is not live, when its
 * lifetime has no hold, when the held reading at its pointer has another lifetime, when it pushed an
 * advance with a value, or when its output or local output is a container on one side only; else
 * the children whose pointer J names (equal or a prefix), and the items from the shorter array
 * length on when the two lengths differ.
 * @param call - A view call after both walks ran
 * @param start - J at the view's start
 * @param trees - Published trees of earlier Solves by the view they returned
 * @param lookups - Slot lookups recorded during the call
 * @returns The record, or undefined when the Solve has no preceding view
 * @throws Error when two readings share a pointer and slot, or a live occurrence has no frozen reading
 */
export function readAskedSolve(
  call: ViewCall,
  start: PresenceStart,
  trees: PublishedTrees,
  lookups: readonly Lookup[],
): AskedSolve | undefined {
  const previous = call.input.canonicalBindings?.previous;
  if (!previous) return undefined;
  const product = call.product!;
  const frozen = call.frozen ?? product;
  const hasHold = call.journal !== undefined;
  const hold = (lifetime: InstanceId | undefined) =>
    hasHold && lifetime !== undefined ? previous.fields.get(lifetime) : undefined;
  const root = call.solution.root;
  const occurrences = listOccurrences(root);
  const frozenByKey = indexReadings(frozen.view.fields.values());
  const lifetimeOf = (field: ProjectedField): InstanceId => {
    const reading = frozenByKey.get(keyOf(field.pointer, field.source.slot));
    if (!reading) throw new Error(`live ${field.pointer} has no frozen reading`);
    return reading.instance;
  };
  const heldByPointer = new Map<string, FieldReading>();
  const childrenOf = new Map<InstanceId, InstanceId[]>();
  for (const reading of previous.fields.values()) {
    heldByPointer.set(readPointer(reading), reading);
    if (reading.parent !== undefined) {
      const list = childrenOf.get(reading.parent) ?? [];
      list.push(reading.instance);
      childrenOf.set(reading.parent, list);
    }
  }
  const overwriting = new Set(
    frozen.derivedAdvance
      .filter((advance) => 'value' in advance)
      .map(({ instance }) => instance),
  );
  const named = start.named;
  const isNamed = (pointer: string) => {
    if (named.has(pointer)) return true;
    for (const target of named) if (target.startsWith(`${pointer}/`)) return true;
    return false;
  };
  const reached = new Set<ProjectedField>([root]);
  const partial = new Set<ProjectedField>();
  const queue = [root];
  while (queue.length > 0) {
    const field = queue.shift()!;
    let all = !field.isLive;
    let forcedFrom = Infinity;
    if (field.isLive) {
      const lifetime = lifetimeOf(field);
      const reading = frozenByKey.get(keyOf(field.pointer, field.source.slot))!;
      const before = heldByPointer.get(field.pointer);
      all =
        !hold(lifetime) ||
        !before ||
        before.instance !== lifetime ||
        overwriting.has(lifetime);
      for (const member of ['output', 'localOutput'] as const) {
        const left = before?.[member];
        const right = reading[member];
        if (before && isContainer(left) !== isContainer(right)) all = true;
        if (Array.isArray(left) && Array.isArray(right) && left.length !== right.length)
          forcedFrom = Math.min(forcedFrom, left.length, right.length);
      }
    }
    if (!all) partial.add(field);
    for (const child of field.children) {
      const index = Number(child.pointer.slice(child.pointer.lastIndexOf('/') + 1));
      if (
        all ||
        isNamed(child.pointer) ||
        (Number.isInteger(index) && index >= forcedFrom)
      ) {
        if (reached.has(child)) continue;
        reached.add(child);
        queue.push(child);
      }
    }
  }
  const published = new Set<InstanceId>();
  const termA = new Set<InstanceId>();
  const termB = new Set<InstanceId>();
  let groups = 0;
  let topGroups = 0;
  let childrenRead = 0;
  const opens = new Set<ProjectedField>();
  const listerOf = new Map<ProjectedField, ProjectedField | undefined>();
  for (const { field, parent } of occurrences) listerOf.set(field, parent);
  const noUnrouted = new Map<ProjectedField, boolean>();
  for (const field of reached) {
    const bound = previous.instancesBySlot?.get(field.source.slot);
    if (bound !== undefined && hold(bound)?.slot === field.source.slot) termA.add(bound);
    if (partial.has(field)) childrenRead += field.children.length;
    noUnrouted.set(field, field.children.every((child) => reached.has(child)));
    if (!field.isLive) continue;
    const lifetime = lifetimeOf(field);
    published.add(lifetime);
    if (!noUnrouted.get(field)) continue;
    const held = childrenOf.get(lifetime) ?? [];
    for (const child of held) termB.add(child);
    if (held.length > 0 && hold(lifetime)) {
      groups++;
      opens.add(field);
    }
  }
  for (const field of opens) {
    let up = listerOf.get(field);
    while (up && !opens.has(up)) up = listerOf.get(up);
    if (!up) topGroups++;
  }
  const universe = new Set<InstanceId>([
    ...previous.fields.keys(),
    ...call.input.previouslyLiveInstances,
  ]);
  const termsOf = new Map<InstanceId, AskedTerm[]>();
  const departedMemo = new Map<InstanceId, boolean>();
  const isDeparted = (lifetime: InstanceId): boolean => {
    const known = departedMemo.get(lifetime);
    if (known !== undefined) return known;
    const terms: AskedTerm[] = [];
    const held = hold(lifetime);
    if (!held) terms.push('no-hold');
    if (termA.has(lifetime)) terms.push('a');
    if (termB.has(lifetime)) terms.push('b');
    if (held?.parent !== undefined && universe.has(held.parent) && isDeparted(held.parent))
      terms.push('c');
    termsOf.set(lifetime, terms);
    const answer = terms.length > 0 && !published.has(lifetime);
    departedMemo.set(lifetime, answer);
    return answer;
  };
  const record = {
    lifetimes: universe.size,
    asked: 0,
    departedBy: { 'no-hold': 0, a: 0, b: 0, c: 0 } as Record<AskedTerm, number>,
    differences: [] as string[],
    kept: { same: 0, equal: 0, differ: [] as string[] },
  };
  for (const lifetime of universe) {
    const departed = isDeparted(lifetime);
    const terms = termsOf.get(lifetime)!;
    if (terms.length > 0) record.asked++;
    if (departed) record.departedBy[terms[0]]++;
    const isLive = frozen.view.fields.has(lifetime);
    const held = previous.fields.get(lifetime);
    const where = `#${lifetime} ${held ? readPointer(held) : '(no reading in P)'}`;
    if (departed === isLive)
      record.differences.push(
        `${where} design ${departed ? 'departed' : 'present'} frozen ${isLive ? 'live' : 'departed'} [${terms.join(' ')}]${published.has(lifetime) ? ' published' : ''}`,
      );
    if (terms.length === 0 && held && isLive) {
      const now = frozen.view.fields.get(lifetime)!;
      if (now === held) record.kept.same++;
      else if (isDeepStrictEqual(now, held)) record.kept.equal++;
      else record.kept.differ.push(`${where} kept, frozen reading differs`);
    }
  }
  const departures: string[] = [];
  const lemma = { checked: 0, exceptions: [] as string[] };
  const reachedLiveByLifetime = new Map<InstanceId, ProjectedField>();
  for (const field of reached)
    if (field.isLive) reachedLiveByLifetime.set(lifetimeOf(field), field);
  for (const lifetime of universe) {
    if (frozen.view.fields.has(lifetime)) continue;
    const held = previous.fields.get(lifetime);
    departures.push(
      `#${lifetime} ${held ? readPointer(held) : '(no reading in P)'} [${termsOf.get(lifetime)!.join(' ')}]`,
    );
    const parent = previous.fields.get(lifetime)?.parent;
    const q = parent === undefined ? undefined : reachedLiveByLifetime.get(parent);
    if (!q || noUnrouted.get(q)) continue;
    lemma.checked++;
    if (!termA.has(lifetime))
      lemma.exceptions.push(
        `#${lifetime} ${readPointer(previous.fields.get(lifetime)!)} departs under ${q.pointer} with an unrouted child, terms [${termsOf.get(lifetime)!.join(' ')}]`,
      );
  }
  return {
    ...record,
    departures,
    lemma,
    groups,
    topGroups,
    childrenRead,
    reached: reached.size,
    occurrences: occurrences.length,
    unreached: readUnreached(call, occurrences, reached, frozenByKey, trees),
    lookups: readLookups(call, lookups),
  };
}

/**
 * Run 2: every live occurrence the driver does not reach carries the frozen walk's lifetime in
 * `source.instance`, and its liveness and public children equal those of P's occurrence of it.
 */
function readUnreached(
  call: ViewCall,
  occurrences: readonly { field: ProjectedField }[],
  reached: ReadonlySet<ProjectedField>,
  frozenByKey: ReadonlyMap<string, FieldReading>,
  trees: PublishedTrees,
): { checked: number; exceptions: string[] } | 'no P tree' {
  const previous = call.input.canonicalBindings!.previous!;
  const previousRoot = trees.get(previous) ?? trees.get(previous.fields);
  if (!previousRoot) return 'no P tree';
  const heldByKey = indexReadings(previous.fields.values());
  const previousByLifetime = new Map<InstanceId, ProjectedField>();
  for (const { field } of listOccurrences(previousRoot)) {
    if (!field.isLive) continue;
    const reading = heldByKey.get(keyOf(field.pointer, field.source.slot));
    if (reading) previousByLifetime.set(reading.instance, field);
  }
  const shape = (field: ProjectedField, byKey: ReadonlyMap<string, FieldReading>) =>
    `${field.isLive}[${field.children
      .map((child) => {
        const lifetime = child.isLive
          ? byKey.get(keyOf(child.pointer, child.source.slot))?.instance
          : child.source.instance;
        return `${keyOf(child.pointer, child.source.slot)}:${child.isLive}:${lifetime}`;
      })
      .join(',')}]`;
  const result = { checked: 0, exceptions: [] as string[] };
  for (const { field } of occurrences) {
    if (!field.isLive || reached.has(field)) continue;
    result.checked++;
    const lifetime = frozenByKey.get(keyOf(field.pointer, field.source.slot))?.instance;
    const where = `${field.pointer} #${lifetime}`;
    if (field.source.instance !== lifetime) {
      result.exceptions.push(`${where} source.instance ${field.source.instance}`);
      continue;
    }
    const before = previousByLifetime.get(lifetime!);
    if (!before) {
      result.exceptions.push(`${where} has no live occurrence in P's tree`);
      continue;
    }
    const now = shape(field, frozenByKey);
    const then = shape(before, heldByKey);
    if (now !== then) result.exceptions.push(`${where} ${then} -> ${now}`);
  }
  return result;
}

/** Run 3: each product walk lookup targets the visiting occurrence's slot or its parent's. */
function readLookups(
  call: ViewCall,
  lookups: readonly Lookup[],
): AskedSolve['lookups'] {
  const result = { walk: 0, after: {} as Record<string, number>, exceptions: [] as string[] };
  for (const lookup of lookups) {
    if (lookup.caller === 'probe' || lookup.caller.startsWith('frozen')) continue;
    if (lookup.caller !== 'collectSolvedView') {
      result.after[lookup.caller] = (result.after[lookup.caller] ?? 0) + 1;
      continue;
    }
    result.walk++;
    const visiting = call.frames[lookup.frameCount - 1];
    const parent =
      visiting?.parentIndex === undefined ? undefined : call.frames[visiting.parentIndex];
    if (visiting && (lookup.slot === visiting.slot || lookup.slot === parent?.slot)) continue;
    result.exceptions.push(
      `slot ${lookup.slot} by ${visiting ? `${visiting.pointer} (slot ${visiting.slot}, parent ${parent?.slot})` : 'no occurrence'} answered ${lookup.answer}`,
    );
  }
  return result;
}

/** One Solve of a scene with its record. */
export interface AskedSceneSolve {
  readonly label: string;
  readonly solve: AskedSolve;
}

/**
 * The listeners that read runs 1 to 3 in every view call: J at the start, lookups during, the
 * record after both walks.
 * @param onSolve - Receives each record of a Solve with a preceding view, with the call
 * @returns The two listeners of the full-walk probe
 */
export function createAskedListeners(
  onSolve: (solve: AskedSolve, call: ViewCall) => void,
): { onViewStart: (call: ViewCall) => void; inspect: (call: ViewCall) => void } {
  const trees: PublishedTrees = new WeakMap();
  let start: PresenceStart = { named: new Set(), provisional: new Map(), computed: new Set() };
  let recording: { lookups: Lookup[]; stop: () => void } | undefined;
  return {
    onViewStart: (call) => {
      start = readPresenceStart(call);
      recording = recordLookups(call);
    },
    inspect: (call) => {
      recording?.stop();
      const solve = readAskedSolve(call, start, trees, recording?.lookups ?? []);
      recording = undefined;
      keepPublishedTree(call, trees);
      if (solve) onSolve(solve, call);
    },
  };
}

/**
 * Run a scene with judge W and read runs 1 to 3 in every Solve that has a preceding view.
 * @param scene - Corpus scene
 * @returns Every such Solve's record, the number of view calls, and W's differences
 */
export async function observeAskedClose(
  scene: CorpusScene,
): Promise<{ solves: AskedSceneSolve[]; views: number; differences: string[] }> {
  const solves: AskedSceneSolve[] = [];
  let label = '';
  const listeners = createAskedListeners((solve) => solves.push({ label, solve }));
  const { differences, views } = await observeFullWalk(scene, {
    onViewStart: listeners.onViewStart,
    inspect: (call, next) => {
      label = next;
      listeners.inspect(call);
    },
  });
  return { solves, views, differences };
}
