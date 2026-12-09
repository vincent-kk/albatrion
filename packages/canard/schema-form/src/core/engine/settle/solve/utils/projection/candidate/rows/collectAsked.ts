import type { InstanceId } from '../../../../../types/address';
import type { FieldReading } from '../../../../../types/solvedState';
import { comparePosition } from '../../../../../utils/order/comparePosition';
import { isRankBelow } from './isRankBelow';
import type { CheckpointVersion } from './CheckpointRows';
import { locateLiveRank } from './locateLiveRank';
import { skipLiveSubtree } from './skipLiveSubtree';

/** An occurrence the view's walk reached, as the close reads it. */
export interface ReachedOccurrence {
  /** Typed slot of the occurrence. */
  readonly slot: string;
  /** The lifetime it published; absent for an occurrence that is not live. */
  readonly instance: InstanceId | undefined;
  /** Whether some public child of the occurrence was not reached. */
  readonly hasUnrouted: boolean;
}

/** What the close asks about, and how it reads the directory the Solve opened on. */
export interface AskedClose {
  /** The directory the Solve opened on; absent before a first layout. */
  readonly opened: Pick<CheckpointVersion, 'order' | 'live' | 'liveCount'> | undefined;
  /** The preceding committed view's readings; absent when nothing is held in this Solve. */
  readonly held: ReadonlyMap<InstanceId, FieldReading> | undefined;
  /** The preceding committed view's slot lookup. */
  readonly previousSlots: { get(slot: string): InstanceId | undefined } | undefined;
  /** The occurrences the walk reached, in walk order. */
  readonly reached: readonly ReachedOccurrence[];
  /** Whether this pass published a lifetime. */
  isPublished(instance: InstanceId): boolean;
  /** The rank a lifetime live in the opened directory has there. */
  readRank(instance: InstanceId): readonly number[];
}

/**
 * Ask the lifetimes of the opened directory whose presence the walk can have lost: with nothing
 * held, every one; otherwise (a) the lifetime the preceding bindings give at a reached occurrence's
 * slot, (b) the opened children of a reached live occurrence whose public children were all reached, and (c) the
 * lifetimes below a departed one, down to the first published lifetime of each branch. A lifetime
 * asked and not published departs; a held lifetime not asked is kept.
 * @param close - The opened directory, the preceding view and the walk's reached occurrences
 * @returns The asked lifetimes, each with its ordinal in the opened order when known; every asked
 * lifetime that is not published and lies in the opened order has its ordinal
 * @throws Error when a lifetime of the opened order has no rank there
 */
export function collectAsked(close: AskedClose): Map<InstanceId, number | undefined> {
  const asked = new Map<InstanceId, number | undefined>();
  const { opened, held } = close;
  const count = opened?.liveCount ?? 0;
  const lifetimeAt = (ordinal: number): InstanceId => {
    const instance = opened?.order.read(ordinal);
    if (instance === undefined) throw new Error(`The opened live order has no lifetime at ${ordinal}`);
    return instance;
  };
  const rankAt = (ordinal: number) => close.readRank(lifetimeAt(ordinal));
  if (!held) {
    for (let ordinal = 0; ordinal < count; ordinal++) asked.set(lifetimeAt(ordinal), ordinal);
    return asked;
  }
  const isOpened = (instance: InstanceId) => opened?.live.read(instance) !== undefined;
  // The walk reaches in rank order (closeAsked.test.ts pins rankReversals at 0), so each group's
  // search starts where the previous one ended.
  let cursor = 0;
  for (const { slot, instance, hasUnrouted } of close.reached) {
    const bound = close.previousSlots?.get(slot);
    if (bound !== undefined && !asked.has(bound) && isOpened(bound)) asked.set(bound, undefined);
    if (instance === undefined || hasUnrouted || !isOpened(instance)) continue;
    const rank = close.readRank(instance);
    let ordinal = locateLiveRank(cursor, count, (at) => comparePosition(rankAt(at), rank) <= 0);
    cursor = ordinal;
    while (ordinal < count) {
      const child = rankAt(ordinal);
      if (!isRankBelow(child, rank)) break;
      asked.set(lifetimeAt(ordinal), ordinal);
      ordinal = skipLiveSubtree(ordinal, count, (at) => isRankBelow(rankAt(at), child));
    }
  }
  const roots: [InstanceId, number][] = [];
  for (const [instance, known] of asked)
    if (!close.isPublished(instance) && isOpened(instance)) {
      const ordinal = known ?? locateOpened(instance, count, close.readRank(instance), rankAt, lifetimeAt);
      asked.set(instance, ordinal);
      roots.push([instance, ordinal]);
    }
  roots.sort((left, right) => left[1] - right[1]);
  const scanned = new Set<InstanceId>();
  for (const [instance, start] of roots) {
    if (scanned.has(instance)) continue;
    const rank = rankAt(start);
    let ordinal = start + 1;
    while (ordinal < count) {
      const below = rankAt(ordinal);
      if (!isRankBelow(below, rank)) break;
      const descendant = lifetimeAt(ordinal);
      asked.set(descendant, ordinal);
      if (!close.isPublished(descendant)) {
        scanned.add(descendant);
        ordinal++;
      } else ordinal = skipLiveSubtree(ordinal, count, (at) => isRankBelow(rankAt(at), below));
    }
  }
  return asked;
}

/**
 * Find a lifetime's ordinal in the opened order by its rank there.
 * @param instance - A lifetime live in the opened directory
 * @param count - Number of live lifetimes in the opened order
 * @param rank - The lifetime's rank in the opened directory
 * @param rankAt - Reads the rank of the lifetime at an ordinal of the opened order
 * @param lifetimeAt - Reads the lifetime at an ordinal of the opened order
 * @returns The ordinal at which the opened order holds the lifetime
 * @throws Error when the order has no such lifetime at that rank
 */
function locateOpened(
  instance: InstanceId,
  count: number,
  rank: readonly number[],
  rankAt: (ordinal: number) => readonly number[],
  lifetimeAt: (ordinal: number) => InstanceId,
): number {
  let ordinal = locateLiveRank(0, count, (at) => comparePosition(rankAt(at), rank) < 0);
  while (ordinal < count && lifetimeAt(ordinal) !== instance && comparePosition(rankAt(ordinal), rank) === 0)
    ordinal++;
  if (ordinal >= count || lifetimeAt(ordinal) !== instance)
    throw new Error(`Lifetime ${instance} is not in the opened live order at its rank`);
  return ordinal;
}
