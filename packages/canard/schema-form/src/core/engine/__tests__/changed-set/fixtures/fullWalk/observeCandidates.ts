import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import type { InstanceId } from '../../../../settle/types/address';
import type { FieldReading } from '../../../../settle/types/solvedState';
import type { CorpusScene } from '../corpus/types';
import { readPointer } from '../journal/observeJournal';
import { isSameContent } from '../readings/isSameContent';
import type { ProductView, ViewCall } from './fullWalkProbe';
import { observeFullWalk } from './observeFullWalk';

/** What the held view of slice 6 would carry into the next Solve, read from the product's result. */
interface HeldFacts {
  /** Pointers whose occurrence pushed a derived or a lineage advance. */
  readonly emitters: ReadonlySet<string>;
  /** Pointers of live readings with a terminal source. */
  readonly terminalHosts: ReadonlySet<string>;
  /** Injects and resets of each lifetime, in list order. */
  readonly attachments: ReadonlyMap<InstanceId, readonly unknown[]>;
}

/** The candidate set V0 of design section 2 step 3, taken when the view starts. */
export interface Candidates {
  readonly pointers: Set<string>;
  readonly slots: Set<string>;
}

/** What the premise pin records for one scene. */
export interface CandidateObservation {
  /** Solves with a held view, each checked. */
  readonly heldSolves: number;
  /** Occurrences that changed or emitted, counted over the held Solves. */
  readonly changed: number;
  /** `<step> solve <n> <pointer> <reason>` for each one neither in V0 nor reached by steps 6 and 7. */
  readonly outside: string[];
  /** W's differences in the same run. */
  readonly differences: string[];
}

/** Options of one observation. */
export interface CandidateOptions {
  /** Mutation: drop the pointer of the first changed occurrence from V0 when V0 holds it. */
  readonly dropsCandidate?: boolean;
}

const pointerOfPath = (path: readonly (string | number)[]) => joinPointer(path.map(String));

/** Pointers of the occurrences a result's advances name, with the reason for each. */
function readEmitters(product: ProductView, fields: ReadonlyMap<InstanceId, FieldReading>): Map<string, string> {
  const emitters = new Map<string, string>();
  for (const { instance } of product.derivedAdvance) {
    const reading = fields.get(instance);
    if (reading) emitters.set(readPointer(reading), 'derived advance');
  }
  for (const advance of product.lineageAdvances) {
    if (advance.kind === 'charged') {
      const reading = fields.get(advance.demand.instance);
      if (reading) emitters.set(readPointer(reading), 'charged advance');
    } else if (advance.kind === 'created')
      emitters.set(pointerOfPath(advance.instance.source.path), 'created advance');
    else emitters.set(pointerOfPath(advance.source.path), `${advance.kind} advance`);
  }
  return emitters;
}

/** Injects and resets by lifetime, in list order. */
function readAttachments(product: ProductView): Map<InstanceId, unknown[]> {
  const attachments = new Map<InstanceId, unknown[]>();
  for (const list of [product.view.injects, product.view.resetInteraction])
    for (const attachment of list) {
      const instance = Reflect.get(Object(Reflect.get(attachment, 'rule')), 'instance');
      if (typeof instance !== 'number') continue;
      const entries = attachments.get(instance) ?? [];
      entries.push(attachment);
      attachments.set(instance, entries);
    }
  return attachments;
}

/** True when a value is an object or an array, the container test of step 7. */
const isContainer = (value: unknown) => typeof value === 'object' && value !== null;

/**
 * The premise pin's probe: at the start of every Solve with a held view, read the root output and
 * copy the journal's two sets; after the Solve, list every occurrence whose reading differs by
 * content from the held one, that entered, or that pushed an advance or changed its attachments,
 * and that is neither in V0 nor reached by an S-visit or a frame edge of steps 6 and 7.
 * @param scene - Corpus scene
 * @param options - The drop-one-candidate mutation
 * @returns The record of the scene
 */
export async function observeCandidates(
  scene: CorpusScene,
  options: CandidateOptions = {},
): Promise<CandidateObservation> {
  const held = new WeakMap<object, HeldFacts>();
  const outside: string[] = [];
  let heldSolves = 0;
  let changed = 0;
  let candidates: Candidates | undefined;
  const onViewStart = (call: ViewCall) => {
    candidates = undefined;
    const previous = call.input.canonicalBindings?.previous;
    if (!previous || !held.has(previous.fields)) return;
    void call.solution.root.output;
    const facts = held.get(previous.fields)!;
    const pointers = new Set([
      ...(call.journal?.computed ?? []),
      ...(call.journal?.registerTargets ?? []),
      ...facts.emitters,
      ...facts.terminalHosts,
    ]);
    for (const instance of call.input.canonicalBindings?.keyEdits?.keys() ?? []) {
      const reading = previous.fields.get(instance);
      if (reading) pointers.add(readPointer(reading));
    }
    candidates = { pointers, slots: new Set(call.solution.demands?.keys() ?? []) };
  };
  const inspect = (call: ViewCall, label: string) => {
    const product = call.product!;
    const fields = product.view.fields;
    const previous = call.input.canonicalBindings?.previous;
    const emitters = readEmitters(product, fields);
    const attachments = readAttachments(product);
    held.set(fields, {
      emitters: new Set(emitters.keys()),
      terminalHosts: new Set([...fields.values()].filter((reading) => reading.terminalSource).map(readPointer)),
      attachments,
    });
    if (!candidates || !previous) return;
    heldSolves++;
    const prior = held.get(previous.fields)!;
    const heldByPointer = new Map([...previous.fields.values()].map((reading) => [readPointer(reading), reading]));
    const reasons = new Map<string, string>();
    for (const [instance, reading] of fields) {
      const pointer = readPointer(reading);
      const before = previous.fields.get(instance);
      if (!before) reasons.set(pointer, 'entered');
      else if (!isSameContent(before, reading))
        reasons.set(pointer, `reading changed: ${Object.keys(reading).filter((member) => !isSameContent(Reflect.get(before, member), Reflect.get(reading, member))).join(', ')}`);
      else if (!isSameContent(prior.attachments.get(instance) ?? [], attachments.get(instance) ?? []))
        reasons.set(pointer, 'attachments changed');
    }
    for (const [pointer, reason] of emitters) if (!reasons.has(pointer)) reasons.set(pointer, reason);
    changed += reasons.size;
    if (options.dropsCandidate) {
      const first = [...reasons.keys()].find((pointer) => candidates!.pointers.has(pointer));
      if (first !== undefined) candidates.pointers.delete(first);
    }
    const reached = readReached(fields, heldByPointer, candidates, product);
    for (const [pointer, reason] of reasons)
      if (!reached.has(pointer)) outside.push(`${label} ${pointer} ${reason}`);
  };
  const { differences } = await observeFullWalk(scene, {
    onViewStart,
    inspect,
  });
  return { heldSolves, changed, outside, differences };
}

/** One cause of the frame rule, named so that a judge can drop it and see which scenes need it. */
export type FrameCause = 'lifetime' | 'notLive' | 'advanceValue' | 'container' | 'arrayLength' | 'all';

/**
 * The pointers the incremental walk visits: V0 (a not live candidate included), then every
 * occurrence below an S-visit, then the children an array edge reaches. A candidate pointer with
 * no live reading (a not live or departed occurrence) S-visits.
 * @param dropped - Mutation: the frame rule without this cause, or without any cause; absent, the whole rule
 */
export function readReached(
  fields: ReadonlyMap<InstanceId, FieldReading>,
  heldByPointer: ReadonlyMap<string, FieldReading>,
  candidates: Candidates,
  product: ProductView,
  dropped?: FrameCause,
): Pick<ReadonlySet<string>, 'has'> {
  const isDropped = (cause: FrameCause) => dropped === cause || dropped === 'all';
  const overwriting = new Set(
    product.derivedAdvance.filter((advance) => 'value' in advance).map(({ instance }) => instance),
  );
  const readings = [...fields.values()];
  const pointerOf = new Map(readings.map((reading) => [reading, readPointer(reading)]));
  const visited = new Set<string>();
  const sRoots: string[] = [];
  for (const reading of readings) {
    const pointer = pointerOf.get(reading)!;
    if (!candidates.pointers.has(pointer) && !(reading.slot && candidates.slots.has(reading.slot))) continue;
    visited.add(pointer);
  }
  const livePointers = new Set(pointerOf.values());
  if (!isDropped('notLive'))
    for (const pointer of candidates.pointers) if (!livePointers.has(pointer)) sRoots.push(pointer);
  for (const reading of readings) {
    const pointer = pointerOf.get(reading)!;
    if (!visited.has(pointer)) continue;
    const before = heldByPointer.get(pointer);
    const sVisits =
      (!isDropped('lifetime') && (!before || before.instance !== reading.instance)) ||
      (!isDropped('advanceValue') && overwriting.has(reading.instance)) ||
      (!isDropped('container') && before !== undefined &&
        (isContainer(before.output) !== isContainer(reading.output) ||
          isContainer(before.localOutput) !== isContainer(reading.localOutput)));
    if (sVisits) sRoots.push(pointer);
    else if (before && !isDropped('arrayLength'))
      for (const member of ['output', 'localOutput'] as const) {
        const left = before[member];
        const right = reading[member];
        if (Array.isArray(left) && Array.isArray(right) && left.length !== right.length)
          for (let index = Math.min(left.length, right.length); index < Math.max(left.length, right.length); index++)
            sRoots.push(`${pointer}/${index}`);
      }
  }
  const isBelowSRoot = (pointer: string) =>
    sRoots.some((root) => pointer === root || pointer.startsWith(root === '' ? '/' : `${root}/`));
  return {
    has: (pointer: string) =>
      visited.has(pointer) || candidates.pointers.has(pointer) || isBelowSRoot(pointer),
  };
}
