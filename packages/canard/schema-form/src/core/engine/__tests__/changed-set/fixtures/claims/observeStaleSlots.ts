import type { InstanceId } from '../../../../settle/types/address';
import type { CorpusScene } from '../corpus/types';
import type { ViewCall } from '../fullWalk/fullWalkProbe';
import { observeFullWalk } from '../fullWalk/observeFullWalk';
import { readPointer } from '../journal/observeJournal';
import { type AnswerPaths, staleSlotProbe } from './staleSlotProbe';

/** One Solve with a preceding view, as claim 1 of the contract review reads it. */
export interface StaleSlotSolve {
  readonly label: string;
  /** Slots where the preceding bindings answer a held lifetime live in the opened directory. */
  readonly answered: number;
  /** The path the preceding bindings' answer took, per slot asked, summed over the closes. */
  readonly paths: AnswerPaths;
  /** `<slot> -> #<l> held at <slot> (<pointer>)[ reached][ published]` per stale answer, every close. */
  readonly stale: string[];
  /** Stale answers at a reached slot whose lifetime this pass did not publish: the premise of the claim. */
  readonly premise: string[];
  /** `#<l> <pointer>` the product close departed. */
  readonly closeDeparted: string[];
  /** `#<l> <pointer>` of the preceding view's lifetimes the frozen walk does not keep live, and the product. */
  readonly frozenGone: string[];
  readonly productGone: string[];
}

/** Arm the probe at a view call's start. */
export function armStaleSlots(call: ViewCall): void {
  staleSlotProbe.closes = [];
  staleSlotProbe.inputSlots = [...call.input.sources.keys()];
}

/**
 * Read one view call after both walks ran, and disarm the probe.
 * @param call - The view call
 * @param label - `<step> solve <n>`
 * @returns The record, or undefined when the Solve has no preceding view
 */
export function readStaleSlots(call: ViewCall, label: string): StaleSlotSolve | undefined {
  const closes = staleSlotProbe.closes ?? [];
  staleSlotProbe.closes = undefined;
  staleSlotProbe.inputSlots = undefined;
  const previous = call.input.canonicalBindings?.previous;
  if (!previous) return undefined;
  const where = (instance: InstanceId) => {
    const held = previous.fields.get(instance);
    return `#${instance} ${held ? readPointer(held) : '(no reading in P)'}`;
  };
  const stale: string[] = [];
  const premise: string[] = [];
  const closeDeparted: string[] = [];
  let answered = 0;
  const paths: AnswerPaths = { provisional: 0, rowHeldReading: 0, rowOtherReading: 0, noHead: 0, headUnpublished: 0, other: 0 };
  for (const close of closes) {
    answered += close.answered;
    for (const key of Object.keys(paths) as (keyof AnswerPaths)[]) paths[key] += close.paths?.[key] ?? 0;
    for (const answer of close.stale) {
      const line = `${answer.slot} -> ${where(answer.instance)} held at ${answer.heldSlot}${answer.isReached ? ' reached' : ''}${answer.isPublished ? ' published' : ''}`;
      stale.push(line);
      if (answer.isReached && !answer.isPublished) premise.push(line);
    }
    for (const instance of close.departed) closeDeparted.push(where(instance));
  }
  const universe = new Set<InstanceId>([
    ...previous.fields.keys(),
    ...call.input.previouslyLiveInstances,
  ]);
  const gone = (fields: ReadonlyMap<InstanceId, unknown>) =>
    [...universe].filter((instance) => !fields.has(instance)).map(where);
  return {
    label,
    answered,
    paths,
    stale,
    premise,
    closeDeparted,
    frozenGone: gone(call.frozen!.view.fields),
    productGone: gone(call.product!.view.fields),
  };
}

/**
 * Run a scene with judge W and read claim 1 in every Solve with a preceding view.
 * @param scene - Corpus scene
 * @returns Each such Solve's record and W's differences
 */
export async function observeStaleSlots(
  scene: CorpusScene,
): Promise<{ solves: StaleSlotSolve[]; w: string[] }> {
  const solves: StaleSlotSolve[] = [];
  const { differences } = await observeFullWalk(scene, {
    onViewStart: armStaleSlots,
    inspect: (call, label) => {
      const solve = readStaleSlots(call, label);
      if (solve) solves.push(solve);
    },
  });
  return { solves, w: differences };
}
