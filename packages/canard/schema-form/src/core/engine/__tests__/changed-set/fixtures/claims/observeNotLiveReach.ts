import type { InstanceId } from '../../../../settle/types/address';
import type { FieldReading } from '../../../../settle/types/solvedState';
import type { CorpusScene } from '../corpus/types';
import type { TakenFrame, ViewCall } from '../fullWalk/fullWalkProbe';
import { observeFullWalk } from '../fullWalk/observeFullWalk';
import { readPointer } from '../journal/observeJournal';

/** How a visited not live occurrence got its lifetime in the walk (collectSolvedView.ts, `existing`). */
export type NotLiveLifetime = 'source' | 'binding' | 'new' | 'skipped';

/** What the view call's start holds for the reach test: J and P's provisional slots. */
export interface ReachStart {
  /** Pointers of `journal.computed` and `journal.registerTargets` when the view starts. */
  readonly named: ReadonlySet<string>;
  /** Provisional entries of P's slot bindings when the view starts: lifetime by slot. */
  readonly provisional: ReadonlyMap<string, InstanceId>;
}

/** The reach record of one Solve. */
export interface SolveReach {
  /** Not live frames the walk gave a lifetime. */
  readonly visited: number;
  /** Not live frames the walk skipped. */
  readonly skipped: number;
  /** Visited ones by how they got their lifetime. */
  readonly lifetimes: Record<Exclude<NotLiveLifetime, 'skipped'>, number>;
  readonly onlyA: number;
  readonly onlyB: number;
  readonly both: number;
  /** `<pointer> <lifetime kind>` of each visited one reached by neither. */
  readonly neither: string[];
  /** Newly allocated ones, and `<pointer>` of each not reached by (a). */
  readonly allocated: number;
  readonly allocatedNotA: string[];
  /** Provisional entries of P whose slot has no frame here: `<slot> P #i product x frozen y`. */
  readonly departedProvisional: string[];
  /** Typed slots that more than one frame takes: `<slot>: <pointer> live <bool>, ...`. */
  readonly sharedSlots: string[];
  /** P's provisional entries. */
  readonly provisionalEntries: number;
  /** Visited not live occurrences whose pointer J does not name: `<pointer> reached by (a) <bool>`. */
  readonly outsideJ: string[];
}

/**
 * Read P's provisional slot entries. They live in the private map of `SlotBindings`, which no
 * member lists; a probe that cannot find that map fails rather than reading none.
 * @param call - A view call at its start
 * @returns Lifetime by slot, empty when there is no P
 * @throws Error when P has slot bindings without the private map
 */
export function readProvisional(call: ViewCall): Map<string, InstanceId> {
  const bindings = call.input.canonicalBindings?.previous?.instancesBySlot;
  const provisional = new Map<string, InstanceId>();
  if (!bindings) return provisional;
  const entries: unknown = Reflect.get(Object(bindings), '__bindings__');
  if (!(entries instanceof Map))
    throw new Error('P slot bindings: no __bindings__ map');
  for (const [slot, binding] of entries) {
    const instance: unknown =
      typeof binding === 'number'
        ? binding
        : Reflect.get(Object(binding), 'instance');
    if (typeof instance !== 'number')
      throw new Error(`P slot bindings: ${String(slot)} has no lifetime`);
    provisional.set(String(slot), instance);
  }
  return provisional;
}

/**
 * Read J and P's provisional entries when a view starts. The root output is read first, as the
 * premise pin does, so that a lazy projection does not grow J after the copy.
 * @param call - A view call at its start
 * @returns The start record
 */
export function readReachStart(call: ViewCall): ReachStart {
  void call.solution.root.output;
  return {
    named: new Set([
      ...(call.journal?.computed ?? []),
      ...(call.journal?.registerTargets ?? []),
    ]),
    provisional: readProvisional(call),
  };
}

/** How the walk found or made a not live frame's lifetime. */
export function readLifetimeKind(frame: TakenFrame): NotLiveLifetime {
  if (frame.sourceInstance !== undefined) return 'source';
  if (frame.bindingAtTake !== undefined) return 'binding';
  return !frame.canAllocate || frame.isDormantLayout ? 'skipped' : 'new';
}

const isContainer = (value: unknown) =>
  typeof value === 'object' && value !== null;

/**
 * Reach (a), design-changed-set-slice-6-rule.md section 1: `named` (an occurrence at a pointer of J),
 * the frame rule bullet (every child is due below an occurrence that is not live, whose lifetime
 * differs from the held one at that pointer, that pushed an advance with a `value`, or whose `output`
 * or `localOutput` is a container on one side only; an array whose lengths differ makes the items
 * from the shorter length on due) and the one driver bullet (a due occurrence pushes its due
 * children; a not due one pushes nothing). The root is due when it has no held result.
 * @param call - A view call after the product walk
 * @param named - J at the view's start
 * @returns Due flag by frame index
 * @throws Error when a frame other than the first has no parent frame
 */
export function readReachedByJournal(
  call: ViewCall,
  named: ReadonlySet<string>,
): boolean[] {
  const { frames } = call;
  const product = call.product!;
  const previous = call.input.canonicalBindings?.previous;
  const heldByPointer = new Map<string, FieldReading>();
  for (const reading of previous?.fields.values() ?? [])
    heldByPointer.set(readPointer(reading), reading);
  const liveByPointer = new Map<string, FieldReading>();
  for (const reading of product.view.fields.values()) {
    const pointer = readPointer(reading);
    if (!liveByPointer.has(pointer)) liveByPointer.set(pointer, reading);
  }
  const overwriting = new Set(
    product.derivedAdvance
      .filter((advance) => 'value' in advance)
      .map(({ instance }) => instance),
  );
  const pushes = (parent: TakenFrame, child: TakenFrame) => {
    if (!parent.isLive) return true;
    const reading = liveByPointer.get(parent.pointer);
    if (!reading)
      throw new Error(`live frame ${parent.pointer} has no reading`);
    const before = heldByPointer.get(parent.pointer);
    if (
      !before ||
      before.instance !== reading.instance ||
      overwriting.has(reading.instance)
    )
      return true;
    for (const member of ['output', 'localOutput'] as const) {
      const left = before[member];
      const right = reading[member];
      if (isContainer(left) !== isContainer(right)) return true;
      if (
        Array.isArray(left) &&
        Array.isArray(right) &&
        left.length !== right.length
      ) {
        const index = Number(
          child.pointer.slice(child.pointer.lastIndexOf('/') + 1),
        );
        if (
          Number.isInteger(index) &&
          index >= Math.min(left.length, right.length)
        )
          return true;
      }
    }
    return false;
  };
  const due: boolean[] = [];
  frames.forEach((frame, index) => {
    if (named.has(frame.pointer)) due.push(true);
    else if (frame.parentIndex === undefined) {
      if (index !== 0)
        throw new Error(`frame ${frame.pointer} has no parent frame`);
      due.push(!previous || !heldByPointer.has(frame.pointer));
    } else
      due.push(
        due[frame.parentIndex] && pushes(frames[frame.parentIndex], frame),
      );
  });
  return due;
}

/**
 * The reach record of one Solve.
 * @param call - A view call after the product walk; the frozen walk is read when it ran
 * @param start - J and P's provisional entries at the view's start
 * @returns The record
 */
export function readSolveReach(call: ViewCall, start: ReachStart): SolveReach {
  const { frames } = call;
  const product = call.product!;
  const reach: { -readonly [Key in keyof SolveReach]: SolveReach[Key] } = {
    visited: 0,
    skipped: 0,
    lifetimes: { source: 0, binding: 0, new: 0 },
    onlyA: 0,
    onlyB: 0,
    both: 0,
    neither: [],
    allocated: 0,
    allocatedNotA: [],
    departedProvisional: [],
    sharedSlots: [],
    provisionalEntries: start.provisional.size,
    outsideJ: [],
  };
  const frameSlots = new Map<string, TakenFrame[]>();
  for (const frame of frames)
    frameSlots.set(frame.slot, [...(frameSlots.get(frame.slot) ?? []), frame]);
  for (const [slot, instance] of start.provisional)
    if (!frameSlots.has(slot))
      reach.departedProvisional.push(
        `${slot} P #${instance} product ${product.instancesBySlot.get(slot) ?? 'none'} frozen ${call.frozen ? (call.frozen.instancesBySlot.get(slot) ?? 'none') : 'not run'}`,
      );
  for (const [slot, taken] of frameSlots)
    if (taken.length > 1)
      reach.sharedSlots.push(
        `${slot}: ${taken.map(({ pointer, isLive }) => `${pointer} live ${isLive}`).join(', ')}`,
      );
  if (frames.every(({ isLive }) => isLive)) return reach;
  const due = readReachedByJournal(call, start.named);
  frames.forEach((frame, index) => {
    if (frame.isLive) return;
    const kind = readLifetimeKind(frame);
    if (kind === 'skipped') {
      reach.skipped++;
      return;
    }
    reach.visited++;
    reach.lifetimes[kind]++;
    const byA = due[index];
    const byB = start.provisional.has(frame.slot);
    if (byA && byB) reach.both++;
    else if (byA) reach.onlyA++;
    else if (byB) reach.onlyB++;
    else reach.neither.push(`${frame.pointer} ${kind}`);
    if (kind === 'new') {
      reach.allocated++;
      if (!byA) reach.allocatedNotA.push(frame.pointer);
    }
    if (!start.named.has(frame.pointer))
      reach.outsideJ.push(`${frame.pointer} reached by (a) ${byA}`);
  });
  return reach;
}

/** One Solve of a scene: its label, its reach and the facts C6 reads. */
export interface ReachSolve {
  readonly label: string;
  readonly reach: SolveReach;
  /** `<pointer> <kind> #<lifetime> a <bool> b <bool>` per not live frame, then bindings and nextInstance. */
  readonly facts: string[];
}

/**
 * Run a scene with judge W and read the reach record of every Solve.
 * @param scene - Corpus scene
 * @returns Every Solve's record and W's differences
 */
export async function observeNotLiveReach(
  scene: CorpusScene,
): Promise<{ solves: ReachSolve[]; differences: string[] }> {
  const solves: ReachSolve[] = [];
  let start: ReachStart = { named: new Set(), provisional: new Map() };
  const { differences } = await observeFullWalk(scene, {
    onViewStart: (call) => {
      start = readReachStart(call);
    },
    inspect: (call, label) => {
      const reach = readSolveReach(call, start);
      solves.push({ label, reach, facts: readReachFacts(call, start) });
    },
  });
  return { solves, differences };
}

/**
 * The facts of one Solve that C6 records: each not live frame with its lifetime kind, its lifetime
 * and both reaches; the bindings of every not live or provisional slot in both walks; nextInstance
 * in both walks; how many pointers W asked the path lookup about.
 * @param call - A view call after both walks ran
 * @param start - J and P's provisional entries at the view's start
 * @returns One line per fact
 */
function readReachFacts(call: ViewCall, start: ReachStart): string[] {
  const product = call.product!;
  const frozen = call.frozen;
  const due = call.frames.some(({ isLive }) => !isLive)
    ? readReachedByJournal(call, start.named)
    : [];
  const facts: string[] = [];
  const slots = new Set<string>(start.provisional.keys());
  call.frames.forEach((frame, index) => {
    if (frame.isLive) return;
    slots.add(frame.slot);
    const kind = readLifetimeKind(frame);
    facts.push(
      `not live ${frame.pointer} ${kind} #${product.instancesBySlot.get(frame.slot) ?? 'none'} in J ${start.named.has(frame.pointer)} a ${due[index]} b ${start.provisional.has(frame.slot)}`,
    );
  });
  for (const slot of [...slots].sort())
    facts.push(
      `binding ${slot} P ${start.provisional.get(slot) ?? 'none'} product ${product.instancesBySlot.get(slot) ?? 'none'} frozen ${frozen?.instancesBySlot.get(slot) ?? 'none'}`,
    );
  facts.push(
    `nextInstance product ${product.nextInstance} frozen ${frozen?.nextInstance ?? 'not run'}`,
  );
  if (frozen) {
    const pointers = [...frozen.instancesByPath.keys()];
    const unequal = pointers.filter(
      (pointer) =>
        product.instancesByPath.get(pointer) !==
        frozen.instancesByPath.get(pointer),
    );
    facts.push(
      `path reads ${pointers.length} unequal ${unequal.join(',') || 'none'}`,
    );
  }
  return facts;
}
