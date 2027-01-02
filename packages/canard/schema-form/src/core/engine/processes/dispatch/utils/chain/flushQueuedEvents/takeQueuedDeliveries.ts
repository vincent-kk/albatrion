import {
  FieldNodeRevisionLedger,
  isTreeRecord,
} from '../../../../../structures/record';
import type { FieldNodeDelivery, FieldNodeRecord } from '../../../../../structures/record';

/**
 * Empty the queue of non-settlement events into one wave, and count each delivered event in its record's revisions.
 * @param runtime - Tree whose queue is emptied
 * @returns The live records with their merged events, in queue order; detached records and other trees' are dropped
 */
export const takeQueuedDeliveries = <Self extends FieldNodeRecord<Self>>(
  runtime: Self['runtime'],
): [Self, FieldNodeDelivery][] => {
  const pending: [Self, FieldNodeDelivery][] = [];
  for (const candidate of runtime.queuedNonSettleEvents ?? []) {
    const delivery = candidate.__pendingNonSettleDelivery__;
    candidate.__pendingNonSettleDelivery__ = undefined;
    if (!delivery) continue;
    if (!isQueuedNode<Self>(candidate, runtime)) continue;
    const node = candidate;
    pending.push([node, delivery]);
    node.__revisionLedger__ = new FieldNodeRevisionLedger(
      node.__revisionLedger__,
      delivery.type,
    );
  }
  runtime.queuedNonSettleEvents = undefined;
  return pending;
};

/**
 * Accept only live records from this runtime for revision accounting.
 * @param candidate - Key held by the pending event table
 * @param runtime - Runtime that owns the pending wave
 * @returns Whether the key is a live node of this tree
 */
const isQueuedNode = <Self extends FieldNodeRecord<Self>>(
  candidate: unknown,
  runtime: Self['runtime'],
): candidate is Self =>
  isTreeRecord<Self>(candidate, runtime) && candidate.isDetached === false;
