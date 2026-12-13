import type { InstanceId } from '../../../../../types/address';
import { comparePosition } from '../../../../../utils/order/comparePosition';
import type { PageEditor } from '../../../checkpoint/PageEditor';
import type { CheckpointVersion } from './CheckpointRows';
import { locateLiveRank } from './locateLiveRank';

/** First publications that change the live order (entering lifetimes and moved ranks), one column per member, in rank order. */
export interface LivePublications {
  /** The published lifetimes. */
  readonly instances: InstanceId[];
  /** Canonical pointers of the publishing occurrences. */
  readonly pointers: string[];
  /** Ranks of the published readings; the live order is rank order. */
  readonly ranks: (readonly number[])[];
  /** Whether the opened directory had no live address for the lifetime. */
  readonly isEntered: boolean[];
}

/** What the order's close reads from the directory it closes. */
export interface LiveOrderClose {
  /** The rank a lifetime of the opened order has there. */
  readRank(instance: InstanceId): readonly number[];
  /** The pointer of the reading an opened lifetime has now. */
  readPointer(instance: InstanceId): string;
  /** Journal a lifetime whose position changed or lies past the opened live range. */
  journal(pointer: string, isEntered: boolean): void;
}

/**
 * Close the live order from its first changed position: remove the departed and the moved
 * lifetimes, place the entering and the moved ones by rank, and stop where nothing is pending and
 * the positions no longer shift. The start is one search for the smallest changed rank; a change
 * near the front rewrites the shifted positions behind it.
 * @param opened - The order and live count the Solve opened on; absent before a first layout
 * @param order - The working order, written where a position's lifetime changes
 * @param inserted - Changing publications, in rank order
 * @param removed - Opened lifetimes that depart or move
 * @param close - Ranks, pointers and the journal of the closing directory
 * @returns The number of live lifetimes
 */
export function closeLiveOrder(
  opened: Pick<CheckpointVersion, 'order' | 'liveCount'> | undefined,
  order: Pick<PageEditor<InstanceId>, 'read' | 'write'>,
  inserted: LivePublications,
  removed: ReadonlySet<InstanceId>,
  close: LiveOrderClose,
): number {
  const count = opened?.liveCount ?? 0;
  const insertedCount = inserted.instances.length;
  if (insertedCount === 0 && removed.size === 0) return count;
  const lifetimeAt = (ordinal: number): InstanceId => {
    const instance = opened?.order.read(ordinal);
    if (instance === undefined) throw new Error(`The opened live order has no lifetime at ${ordinal}`);
    return instance;
  };
  let first: readonly number[] | undefined = inserted.ranks[0];
  for (const instance of removed) {
    const rank = close.readRank(instance);
    if (first === undefined || comparePosition(rank, first) < 0) first = rank;
  }
  const start = first === undefined || count === 0 ? 0
    : locateLiveRank(0, count, (at) => comparePosition(close.readRank(lifetimeAt(at)), first) < 0);
  let read = start;
  let write = start;
  let next = 0;
  let passed = 0;
  const place = (instance: InstanceId, pointer: string, isEntered: boolean) => {
    const changes = order.read(write) !== instance;
    if (changes) order.write(write, instance);
    if (changes || write >= count) close.journal(pointer, isEntered);
    write++;
  };
  while (next < insertedCount || passed < removed.size || write !== read) {
    const lifetime = read < count ? lifetimeAt(read) : undefined;
    if (lifetime !== undefined && removed.has(lifetime)) {
      read++;
      passed++;
      continue;
    }
    if (next < insertedCount &&
      (lifetime === undefined || comparePosition(inserted.ranks[next], close.readRank(lifetime)) < 0)) {
      place(inserted.instances[next], inserted.pointers[next], inserted.isEntered[next]);
      next++;
    } else if (lifetime !== undefined) {
      place(lifetime, close.readPointer(lifetime), false);
      read++;
    } else break;
  }
  return write + count - read;
}
