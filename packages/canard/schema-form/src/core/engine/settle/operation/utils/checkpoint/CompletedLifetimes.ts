import type { InstanceId } from '../../../types/address';

/** First completed membership and the disjoint history admitted by later successful Solves. */
export class CompletedLifetimes extends Set<InstanceId> {
  /**
   * Pin first membership without enumerating it and keep subsequent admissions in order.
   * @param __first__ - Read-only membership of the first completed Solve
   * @param __later__ - Later members absent from the first checkpoint, in first-admission order
   */
  constructor(
    private readonly __first__: ReadonlySet<InstanceId>,
    private readonly __later__: ReadonlySet<InstanceId>,
  ) { super(); }

  /** @returns The total of the disjoint first and later memberships. */
  get size(): number { return this.__first__.size + this.__later__.size; }

  /** @param instance - Lifetime to look up. @returns Whether any completed Solve published it. */
  has(instance: InstanceId): boolean { return this.__first__.has(instance) || this.__later__.has(instance); }

  /** @returns Membership in the order in which it first completed. */
  *keys(): SetIterator<InstanceId> { yield* this.__first__; yield* this.__later__; }

  /** @returns The same ordered membership used by key enumeration. */
  values(): SetIterator<InstanceId> { return this.keys(); }

  /** @returns Pairs in the same first-admission order as a native set. */
  *entries(): SetIterator<[InstanceId, InstanceId]> {
    for (const instance of this) yield [instance, instance];
  }

  /** @returns The ordered first-admission iterator. */
  [Symbol.iterator](): SetIterator<InstanceId> { return this.keys(); }

  /**
   * Observe the exact historical membership in first-admission order.
   * @param callback - Set visitor
   * @param receiver - Callback receiver supplied by the caller
   * @returns Nothing. Every lifetime is supplied once.
   */
  forEach(callback: (value: InstanceId, key: InstanceId, set: Set<InstanceId>) => void, receiver?: unknown): void {
    for (const instance of this) callback.call(receiver, instance, instance, this);
  }
}
