import type { ProjectedField } from '../../../../settle/solve/types/projectedField';
import { selectProjectedChildren } from '../../../../settle/solve/utils/projection/utils/selectProjectedChildren';
import type { InstanceId } from '../../../../settle/types/address';
import type {
  FieldReading,
  SolvedBaseline,
} from '../../../../settle/types/solvedState';
import type { CorpusScene } from '../corpus/types';
import type { ViewCall } from '../fullWalk/fullWalkProbe';
import { observeFullWalk } from '../fullWalk/observeFullWalk';
import { readPointer } from '../journal/observeJournal';
import {
  type ReachStart,
  readLifetimeKind,
  readReachStart,
  readReachedByJournal,
} from './observeNotLiveReach';

/**
 * The published tree of the latest Solve, kept by the two view objects it returned. Only the latest
 * is kept: a tree retains its Solve's input and through it the preceding view, so a map from every
 * view to its tree holds every tree of a run, which grows with the square of the form.
 */
export interface PublishedTrees {
  latest?: { readonly view: object; readonly fields: object; readonly root: ProjectedField };
}

/**
 * Find the published tree of the view a Solve names as P.
 * @param trees - The kept tree
 * @param previous - P, the preceding view of the Solve
 * @returns P's tree, or undefined when the kept tree is not P's
 */
export function readPublishedTree(
  trees: PublishedTrees,
  previous: SolvedBaseline,
): ProjectedField | undefined {
  const latest = trees.latest;
  return latest && (latest.view === previous || latest.fields === previous.fields)
    ? latest.root
    : undefined;
}

/** How the predicate decided a lifetime of P. */
type PresenceRule = 'published' | 'found' | 'root' | 'lists' | 'inherited';

/** The presence record of one Solve that has a preceding view. */
export interface SolvePresence {
  /** Lifetimes of P asked. */
  readonly asked: number;
  /** `#<l> <pointer> present <bool> frozen <bool> by <rule>` for every lifetime where they differ. */
  readonly differences: string[];
  /** `#<l> <pointer> present <bool> by <rule>` for every lifetime of P the frozen walk does not publish. */
  readonly departures: string[];
  /** Child lookups the predicate made (selectProjectedChildren calls inside `lists`). */
  readonly presenceLookups: number;
  /** Child lookups the path from the root to the pointers of J made. */
  readonly pathLookups: number;
  /** Occurrences of the published tree, and how many of them are reached. */
  readonly occurrences: number;
  readonly reached: number;
  /** Theorem U: objects compared, replaced ones, new positions, and each one J.computed does not name. */
  readonly theorem: TheoremRecord | 'no P tree';
  /** Theorem U against J.computed when both walks have returned. */
  readonly theoremAtEnd: TheoremRecord | 'no P tree';
  /** Item C: held readings checked and each whose parent is not the lifetime of the occurrence listing it. */
  readonly parents: { checked: number; exceptions: string[] } | 'no P tree';
  /** R-b1: each departure root with the candidate rule of slice S-b it falls under, or none. */
  readonly departureRoots: string[];
  /** Reached occurrences with public children all of which are reached. */
  readonly allChildrenRouted: number;
}

const keyOf = (pointer: string, slot: string | undefined) =>
  `${pointer}|${slot ?? '?'}`;

/** The occurrences of a published tree in preorder, with the occurrence listing each. */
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

/** Index the readings of a view by pointer and slot; a second reading at one key is an error. */
function indexReadings(
  fields: Iterable<FieldReading>,
): Map<string, FieldReading> {
  const index = new Map<string, FieldReading>();
  for (const reading of fields) {
    const key = keyOf(readPointer(reading), reading.slot);
    if (index.has(key)) throw new Error(`two readings at ${key}`);
    index.set(key, reading);
  }
  return index;
}

/**
 * The presence record of one Solve, design-s3-kept-and-close.md section 1, on the present engine.
 * `reached` is the union of (i) every occurrence on the path from the root to a pointer of J,
 * found with selectProjectedChildren in the public scope (the design's "passed through"), and
 * (ii) every occurrence readReachedByJournal makes due: the rule file's "named", "frame rule" and
 * "one driver" bullets (design-changed-set-slice-6-rule.md section 1). The visits are the full
 * walk's frames restricted to the reached occurrences.
 * @param call - A view call after both walks ran
 * @param start - J and P's provisional entries at the view's start
 * @param trees - Published trees of earlier Solves by the view they returned
 * @returns The record, or undefined when the Solve has no preceding view
 * @throws Error when two frames or two readings share a pointer and slot
 */
export function readSolvePresence(
  call: ViewCall,
  start: PresenceStart,
  trees: PublishedTrees,
): SolvePresence | undefined {
  const previous: SolvedBaseline | undefined =
    call.input.canonicalBindings?.previous;
  const product = call.product!;
  const frozen = call.frozen;
  if (!previous) return undefined;
  const root = call.solution.root;
  const occurrences = listOccurrences(root);
  const listerOf = new Map<ProjectedField, ProjectedField | undefined>();
  for (const { field, parent } of occurrences) listerOf.set(field, parent);
  const frameByKey = new Map<string, number>();
  call.frames.forEach((frame, index) => {
    const key = keyOf(frame.pointer, frame.slot);
    if (frameByKey.has(key)) throw new Error(`two frames at ${key}`);
    frameByKey.set(key, index);
  });
  const productByKey = indexReadings(product.view.fields.values());
  const lifetimeOf = (field: ProjectedField): InstanceId | undefined => {
    if (field.isLive)
      return productByKey.get(keyOf(field.pointer, field.source.slot))
        ?.instance;
    const index = frameByKey.get(keyOf(field.pointer, field.source.slot));
    if (
      index === undefined ||
      readLifetimeKind(call.frames[index]) === 'skipped'
    )
      return undefined;
    return product.instancesBySlot.get(field.source.slot);
  };
  const reached = new Set<ProjectedField>();
  let pathLookups = 0;
  for (const pointer of start.named) {
    reached.add(root);
    const descend = (q: ProjectedField) => {
      if (q.pointer === pointer) return;
      pathLookups++;
      for (const child of selectProjectedChildren(q, pointer, 'public'))
        if (
          child.pointer === pointer ||
          pointer.startsWith(`${child.pointer}/`)
        ) {
          reached.add(child);
          descend(child);
        }
    };
    descend(root);
  }
  const due =
    call.frames.length > 0 ? readReachedByJournal(call, start.named) : [];
  for (const { field } of occurrences) {
    const index = frameByKey.get(keyOf(field.pointer, field.source.slot));
    if (index !== undefined && due[index]) reached.add(field);
  }
  const published = new Set<InstanceId>();
  const found = new Set<InstanceId>();
  const reachedByLifetime = new Map<InstanceId, ProjectedField>();
  for (const field of reached) {
    const lifetime = lifetimeOf(field);
    if (lifetime === undefined) continue;
    if (!reachedByLifetime.has(lifetime))
      reachedByLifetime.set(lifetime, field);
    if (field.isLive) published.add(lifetime);
    else found.add(lifetime);
  }
  for (const lifetime of published) found.delete(lifetime);
  let presenceLookups = 0;
  const lists = (q: ProjectedField, held: FieldReading) => {
    presenceLookups++;
    return selectProjectedChildren(q, readPointer(held), 'public').some(
      (child) => child.source.slot === held.slot && child.isLive,
    );
  };
  const memo = new Map<InstanceId, { present: boolean; rule: PresenceRule }>();
  const present = (
    lifetime: InstanceId,
  ): { present: boolean; rule: PresenceRule } => {
    const known = memo.get(lifetime);
    if (known) return known;
    let answer: { present: boolean; rule: PresenceRule };
    const held = previous.fields.get(lifetime);
    if (published.has(lifetime)) answer = { present: true, rule: 'published' };
    else if (found.has(lifetime)) answer = { present: false, rule: 'found' };
    else if (held?.parent === undefined)
      answer = { present: true, rule: 'root' };
    else {
      const parentOccurrence = reachedByLifetime.get(held.parent);
      const parent = present(held.parent).present;
      answer = parentOccurrence
        ? { present: parent && lists(parentOccurrence, held), rule: 'lists' }
        : { present: parent, rule: 'inherited' };
    }
    memo.set(lifetime, answer);
    return answer;
  };
  const differences: string[] = [];
  const departures: string[] = [];
  const departed = new Set<InstanceId>();
  const expected = frozen?.view.fields ?? product.view.fields;
  for (const [lifetime, held] of previous.fields.entries()) {
    const { present: isPresent, rule } = present(lifetime);
    const isLive = expected.has(lifetime);
    const where = `#${lifetime} ${readPointer(held)}`;
    if (isPresent !== isLive)
      differences.push(
        `${where} present ${isPresent} frozen ${isLive} by ${rule}`,
      );
    if (!isLive) {
      departed.add(lifetime);
      departures.push(`${where} present ${isPresent} by ${rule}`);
    }
  }
  const departureRoots: string[] = [];
  for (const lifetime of departed) {
    const held = previous.fields.get(lifetime)!;
    if (held.parent !== undefined && departed.has(held.parent)) continue;
    departureRoots.push(
      `#${lifetime} ${readPointer(held)} ${classifyRoot(lifetime, held)}`,
    );
  }
  function classifyRoot(lifetime: InstanceId, held: FieldReading): string {
    if (found.has(lifetime)) return 'rule 1';
    const q =
      held.parent === undefined
        ? undefined
        : reachedByLifetime.get(held.parent);
    if (!q) return 'none: its parent is not reached';
    const rank = held.rank.join('.');
    const entered = q.children.some((child) => {
      if (!reached.has(child)) return false;
      const reading = productByKey.get(keyOf(child.pointer, child.source.slot));
      return (
        reading !== undefined &&
        !previous!.fields.has(reading.instance) &&
        reading.rank.join('.') === rank
      );
    });
    if (entered) return 'rule 2';
    if (q.children.length === 0) return 'rule 3 (no public child)';
    if (q.children.every((child) => reached.has(child)))
      return 'rule 3 (every public child routed to)';
    return `none: under ${q.pointer} with ${q.children.length} public children, ${q.children.filter((child) => reached.has(child)).length} reached`;
  }
  let allChildrenRouted = 0;
  for (const field of reached)
    if (
      field.children.length > 0 &&
      field.children.every((child) => reached.has(child))
    )
      allChildrenRouted++;
  const previousRoot = readPublishedTree(trees, previous);
  return {
    asked: previous.fields.size,
    differences,
    departures,
    presenceLookups,
    pathLookups,
    occurrences: occurrences.length,
    reached: reached.size,
    theorem: previousRoot
      ? readTheorem(root, previousRoot, start.computed)
      : 'no P tree',
    theoremAtEnd: previousRoot
      ? readTheorem(root, previousRoot, new Set(call.journal?.computed ?? []))
      : 'no P tree',
    parents: previousRoot ? readParents(previous, previousRoot) : 'no P tree',
    departureRoots,
    allChildrenRouted,
  };
}

/**
 * Theorem U: every occurrence of the published tree that is not the same object as the occurrence
 * at the same pointer and slot of P's published tree has its pointer in J.computed.
 */
function readTheorem(
  root: ProjectedField,
  previousRoot: ProjectedField,
  computed: ReadonlySet<string>,
): TheoremRecord {
  const before = new Map<string, ProjectedField>();
  for (const { field } of listOccurrences(previousRoot))
    before.set(keyOf(field.pointer, field.source.slot), field);
  const result: TheoremRecord = {
    compared: 0,
    replaced: 0,
    added: 0,
    unnamed: [],
    unnamedChanged: [],
  };
  for (const { field } of listOccurrences(root)) {
    result.compared++;
    const old = before.get(keyOf(field.pointer, field.source.slot));
    if (old === field) continue;
    if (old) result.replaced++;
    else result.added++;
    if (computed.has(field.pointer)) continue;
    const line = `${field.pointer} ${old ? 'replaced' : 'new position'} live ${field.isLive}`;
    result.unnamed.push(line);
    if (!old || readShape(old) !== readShape(field))
      result.unnamedChanged.push(
        `${line}: ${old ? readShape(old) : 'none'} -> ${readShape(field)}`,
      );
  }
  return result;
}

/** What the presence predicate reads of an occurrence: its liveness and its public children's pointers, slots and liveness. */
const readShape = (field: ProjectedField) =>
  `${field.isLive}[${field.children.map((child) => `${keyOf(child.pointer, child.source.slot)}:${child.isLive}`).join(',')}]`;

/** Theorem U's record: replaced objects, and the unnamed ones whose shape the predicate reads differs from P's. */
export interface TheoremRecord {
  compared: number;
  replaced: number;
  added: number;
  unnamed: string[];
  unnamedChanged: string[];
}

/** Item C: each held reading's parent is the lifetime of the occurrence that lists it in P's tree. */
function readParents(
  previous: SolvedBaseline,
  previousRoot: ProjectedField,
): { checked: number; exceptions: string[] } {
  const heldByKey = indexReadings(previous.fields.values());
  const listing = new Map<string, ProjectedField | undefined>();
  for (const { field, parent } of listOccurrences(previousRoot))
    if (field.isLive)
      listing.set(keyOf(field.pointer, field.source.slot), parent);
  const result = { checked: 0, exceptions: [] as string[] };
  for (const held of previous.fields.values()) {
    result.checked++;
    const key = keyOf(readPointer(held), held.slot);
    if (!listing.has(key)) {
      result.exceptions.push(
        `#${held.instance} ${key} is not a live occurrence of P's tree`,
      );
      continue;
    }
    const lister = listing.get(key);
    const expected = lister
      ? heldByKey.get(keyOf(lister.pointer, lister.source.slot))?.instance
      : undefined;
    if (held.parent !== expected)
      result.exceptions.push(
        `#${held.instance} ${key} parent ${held.parent} lister ${expected}`,
      );
  }
  return result;
}

/** One Solve of a scene with its presence record. */
export interface PresenceSolve {
  readonly label: string;
  readonly presence: SolvePresence;
}

/** J at the view's start, with J.computed apart for theorem U. */
export interface PresenceStart extends ReachStart {
  readonly computed: ReadonlySet<string>;
}

/**
 * Read J at a view's start: the notLiveReach start record, with J.computed apart.
 * @param call - A view call at its start
 * @returns The start record
 */
export function readPresenceStart(call: ViewCall): PresenceStart {
  const start = readReachStart(call);
  return { ...start, computed: new Set(call.journal?.computed ?? []) };
}

/**
 * Remember the published tree a Solve returned, by both view objects, in place of the earlier one,
 * so the next Solve finds P's tree.
 * @param call - A view call after both walks ran
 * @param trees - The holder to replace the kept tree in
 */
export function keepPublishedTree(call: ViewCall, trees: PublishedTrees): void {
  if (!call.product) return;
  const { view } = call.product;
  trees.latest = { view, fields: view.fields, root: call.solution.root };
}

/**
 * Run a scene with judge W and read the presence record of every Solve that has a preceding view.
 * @param scene - Corpus scene
 * @returns Every such Solve's record, the number of Solves, and W's differences
 */
export async function observePresence(
  scene: CorpusScene,
): Promise<{ solves: PresenceSolve[]; views: number; differences: string[] }> {
  const solves: PresenceSolve[] = [];
  const trees: PublishedTrees = {};
  let start: PresenceStart = {
    named: new Set(),
    provisional: new Map(),
    computed: new Set(),
  };
  const { differences, views } = await observeFullWalk(scene, {
    onViewStart: (call) => {
      start = readPresenceStart(call);
    },
    inspect: (call, label) => {
      const presence = readSolvePresence(call, start, trees);
      keepPublishedTree(call, trees);
      if (presence) solves.push({ label, presence });
    },
  });
  return { solves, views, differences };
}
