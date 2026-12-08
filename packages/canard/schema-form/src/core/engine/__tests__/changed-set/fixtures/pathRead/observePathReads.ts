import type { ProjectedField } from '../../../../settle/solve/types/projectedField';
import { runScene } from '../corpus/runScene';
import type { CorpusScene } from '../corpus/types';
import { compareViewSnapshots } from '../fullWalk/compareViewSnapshots';
import type { FrozenWalkMutation } from '../fullWalk/frozen/core/engine/settle/solve/utils/view/collectSolvedView';
import {
  type ViewCall,
  disarmFullWalkProbe,
  fullWalkProbe,
} from '../fullWalk/fullWalkProbe';
import { readProductFlagEvaluations } from '../fullWalk/readProductFlagEvaluations';
import { readWalkSnapshots } from '../fullWalk/readWalkSnapshots';
import { disarmEngineProbe, engineProbe } from '../probe/engineProbe';

/** One pointer where the product's path read and the frozen walk's map answer differently. */
export interface PathReadExample {
  readonly scene: string;
  /** `<step> solve <n>`. */
  readonly operation: string;
  readonly pointer: string;
  readonly product: number | undefined;
  readonly frozen: number | undefined;
}

/** What the every-pointer comparison records for a set of scenes. */
export interface PathReadObservation {
  /** Solves compared. */
  solves: number;
  /** Pointers asked of both, summed over Solves: every occurrence's, every reader's, every frozen key. */
  asked: number;
  /** Pointers a reader of the Solve asked, summed over Solves. */
  askedByReaders: number;
  /** Asked pointers that are not keys of the frozen map, summed over Solves. */
  outsideFrozen: number;
  /** Of those, the pointers where the product's read answers a lifetime. */
  answeredOutsideFrozen: number;
  /** Pointers whose answers differ, summed over Solves. */
  differences: number;
  /** Per distinct shape of difference: its count and its first example. */
  shapes: Record<string, { count: number; example: PathReadExample }>;
  /** Per Solve and pointer: pointers with two or more occurrences, with two or more live ones, and with an occurrence at its parent's pointer. */
  sharedPointers: {
    occurrences: number;
    live: number;
    underSamePointer: number;
  };
  /** The first ten pointers with two or more occurrences, with both answers. */
  sharedExamples: (PathReadExample & { occurrences: number; live: number })[];
  /** The product's flag outcomes: all, with an error, on a host lifetime created in the same Solve, and those with an error. */
  flags: {
    reported: number;
    errors: number;
    onCreatedHost: number;
    errorsOnCreatedHost: number;
  };
  /** Judge W's differences, as `<scene> <operation> <member>`, when W was asked to run. */
  wDifferences: string[];
}

/** Facts of the occurrences at one pointer. */
interface PointerOccurrences {
  count: number;
  live: number;
  underSamePointer: number;
}

/** A fresh, empty observation. */
export function createPathReadObservation(): PathReadObservation {
  return {
    solves: 0,
    asked: 0,
    askedByReaders: 0,
    outsideFrozen: 0,
    answeredOutsideFrozen: 0,
    differences: 0,
    shapes: {},
    sharedPointers: { occurrences: 0, live: 0, underSamePointer: 0 },
    sharedExamples: [],
    flags: { reported: 0, errors: 0, onCreatedHost: 0, errorsOnCreatedHost: 0 },
    wDifferences: [],
  };
}

/**
 * Run a scene and, at the end of every Solve, ask the product's path read and the frozen walk's
 * map at every pointer of every occurrence of the projected tree (children and latent equation
 * children, live or not, visited or not), at every pointer a reader of the Solve asked and at
 * every key of the frozen map. An absent frozen key is the answer undefined.
 * @param scene - Corpus scene to run
 * @param observation - Receives the counts, added to what it holds
 * @param judgesW - Also run judge W's member comparison in each Solve
 * @param mutation - A deliberate defect of the frozen walk, to show that the comparison sees one
 */
export async function observePathReads(
  scene: CorpusScene,
  observation: PathReadObservation,
  judgesW = false,
  mutation?: FrozenWalkMutation,
): Promise<void> {
  fullWalkProbe.mutation = mutation;
  let step = '';
  let solveOfStep = 0;
  let isComparing = false;
  let previousFailures: readonly string[] = [];
  let record: { asked: Map<string, Set<string>>; call?: ViewCall } | undefined;
  engineProbe.onSolveStart = () => {
    record = { asked: new Map() };
  };
  engineProbe.onPathRead = ({ pointer, reader }) => {
    if (isComparing || !record) return;
    const readers = record.asked.get(pointer);
    if (readers) readers.add(reader);
    else record.asked.set(pointer, new Set([reader]));
  };
  fullWalkProbe.onView = (call) => {
    if (record) record.call = call;
    if (!judgesW || !call.product || !call.frozen) return;
    isComparing = true;
    try {
      const snapshots = readWalkSnapshots(call, step, previousFailures);
      previousFailures = snapshots.failures;
      for (const difference of compareViewSnapshots(
        snapshots.product,
        snapshots.readFrozen(),
      ))
        observation.wDifferences.push(`${scene.name} ${step} ${difference}`);
    } finally {
      isComparing = false;
    }
  };
  engineProbe.onSolve = () => {
    solveOfStep++;
    const operation = `${step} solve ${solveOfStep}`;
    const call = record?.call;
    const asked = record?.asked ?? new Map<string, Set<string>>();
    record = undefined;
    if (!call?.product || !call.frozen)
      throw new Error(`${scene.name} ${operation}: a walk did not run`);
    observation.solves++;
    const occurrences = readOccurrences(call.solution.root);
    const visited = new Set(call.frames.map(({ pointer }) => pointer));
    const pointers = new Set([
      ...occurrences.keys(),
      ...asked.keys(),
      ...call.frozen.instancesByPath.keys(),
    ]);
    observation.asked += pointers.size;
    observation.askedByReaders += asked.size;
    const created = new Set(
      call.product.lineageAdvances.flatMap((advance) =>
        advance.kind === 'created' ? [advance.instance.source.instance] : [],
      ),
    );
    for (const { instance, error } of readProductFlagEvaluations(call, call.product)) {
      observation.flags.reported++;
      if (error) observation.flags.errors++;
      if (!created.has(instance)) continue;
      observation.flags.onCreatedHost++;
      if (error) observation.flags.errorsOnCreatedHost++;
    }
    for (const facts of occurrences.values()) {
      if (facts.count > 1) observation.sharedPointers.occurrences++;
      if (facts.live > 1) observation.sharedPointers.live++;
      if (facts.underSamePointer > 0)
        observation.sharedPointers.underSamePointer++;
    }
    isComparing = true;
    try {
      for (const pointer of pointers) {
        const product: number | undefined =
          call.product.instancesByPath.get(pointer);
        const frozen: number | undefined =
          call.frozen.instancesByPath.get(pointer);
        if (!call.frozen.instancesByPath.has(pointer)) {
          observation.outsideFrozen++;
          if (product !== undefined) observation.answeredOutsideFrozen++;
        }
        const facts = occurrences.get(pointer);
        if (facts && facts.count > 1 && observation.sharedExamples.length < 10)
          observation.sharedExamples.push({
            scene: scene.name,
            operation,
            pointer,
            product,
            frozen,
            occurrences: facts.count,
            live: facts.live,
          });
        if (product === frozen) continue;
        observation.differences++;
        const readers = asked.get(pointer);
        const shape = [
          frozen === undefined
            ? 'frozen none'
            : product === undefined
              ? 'product none'
              : 'both answer, differ',
          `occurrences ${facts?.count ?? 0}, live ${facts?.live ?? 0}`,
          visited.has(pointer) ? 'visited' : 'not visited',
          readers
            ? `asked by ${[...readers].sort().join(', ')}`
            : 'asked by no reader',
        ].join('; ');
        const entry = (observation.shapes[shape] ??= {
          count: 0,
          example: { scene: scene.name, operation, pointer, product, frozen },
        });
        entry.count++;
      }
    } finally {
      isComparing = false;
    }
  };
  try {
    await runScene(scene, (next) => {
      step = next;
      solveOfStep = 0;
    });
  } finally {
    disarmEngineProbe();
    disarmFullWalkProbe();
  }
}

/** Every occurrence of the projected tree by pointer: children and latent equation children. */
function readOccurrences(
  root: ProjectedField,
): Map<string, PointerOccurrences> {
  const byPointer = new Map<string, PointerOccurrences>();
  const seen = new Set<ProjectedField>();
  const pending: [ProjectedField, string | undefined][] = [[root, undefined]];
  for (let next = pending.pop(); next; next = pending.pop()) {
    const [field, parentPointer] = next;
    if (seen.has(field)) continue;
    seen.add(field);
    const facts = byPointer.get(field.pointer) ?? {
      count: 0,
      live: 0,
      underSamePointer: 0,
    };
    facts.count++;
    if (field.isLive) facts.live++;
    if (parentPointer === field.pointer) facts.underSamePointer++;
    byPointer.set(field.pointer, facts);
    for (const child of [...field.children, ...(field.equationChildren ?? [])])
      pending.push([child, field.pointer]);
  }
  return byPointer;
}
