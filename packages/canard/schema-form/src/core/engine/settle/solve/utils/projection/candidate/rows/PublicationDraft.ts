import type { InstanceId } from '../../../../../types/address';
import { CheckpointRadix } from './CheckpointRadix';
import { PublicationOrder } from './PublicationOrder';
import { buildPublication } from './utils/publication/buildPublication';
import { joinPublication } from './utils/publication/joinPublication';
import type { PublicationNode } from './utils/publication/PublicationNode';

/** @param rank - Prior order rank. @returns Its lexically ordered exact key. */
function rankKey(rank: number): string {
  return String(rank).padStart(16, '0');
}

/** Ordered interval claims and new reached batches of a single publication. */
export class PublicationDraft {
  private __claims__ = new CheckpointRadix<{ readonly start: number; readonly end: number }>();
  private __sameOrder__ = true;
  private __completed__: PublicationOrder | undefined;
  private readonly __born__ = new Set<InstanceId>();
  private __root__: PublicationNode | undefined;
  private __reached__: InstanceId[] = [];
  /** Distinct prior lifetimes that the current publication has yet to claim. */
  private __unmatchedLifetimes__: number;
  /** Last lifetime whose prior rank was resolved; the predecessor order stays fixed until the draft seals. */
  private __rankedInstance__: InstanceId | undefined;
  private __rankedPosition__: number | undefined;
  count = 0;

  /** @param __previous__ - Selected prior order to splice and subtract from. */
  constructor(private __previous__ = new PublicationOrder()) {
    this.__unmatchedLifetimes__ = __previous__.size;
  }

  /**
   * Test membership in the selected prefix without searching a run.
   * @param instance - Lifetime being visited or queried
   * @returns Whether this draft already published it.
   */
  has(instance: InstanceId): boolean {
    if (this.__completed__) return this.__completed__.position(instance) !== undefined;
    if (this.__born__.has(instance)) return true;
    const rank = this.__priorRank__(instance);
    return rank !== undefined && (this.__claims__.through(rankKey(rank))?.end ?? -1) > rank;
  }

  /**
   * Publish a reached lifetime at its first appearance.
   * @param instance - Lifetime that has not been published by this draft
   * @returns Nothing. Its existing rank is claimed, or it is admitted as new.
   */
  append(instance: InstanceId): void {
    const rank = this.__priorRank__(instance);
    if (rank === undefined) this.__born__.add(instance);
    else this.__claim__(rank, rank + 1);
    this.__sameOrder__ &&= rank === this.count;
    this.__reached__.push(instance);
    this.count++;
  }

  /**
   * Append a certified prior interval at the current prefix boundary.
   * @param start - Inclusive prior publication rank
   * @param end - Exclusive prior publication rank
   * @returns Whether no member was already emitted by this draft.
   */
  borrow(start: number, end: number): boolean {
    if (start === end) return true;
    const first = rankKey(start);
    const last = rankKey(end);
    if ((this.__claims__.through(first)?.end ?? -1) > start ||
      !this.__claims__.entries(first, last).next().done) return false;
    this.__sameOrder__ &&= start === this.count;
    this.__claim__(start, end);
    this.__flush__();
    this.__root__ = joinPublication(this.__root__, this.__previous__.slice(start, end));
    this.count += end - start;
    return true;
  }

  /**
   * Close the spliced order. Enumerate only unclaimed leaves, in their prior order.
   * @returns Spliced order and exact prior-order deletions.
   */
  finish(): { order: PublicationOrder; departed: readonly InstanceId[] } {
    if (this.__sameOrder__ && this.count === this.__previous__.size)
      return this.__seal__(this.__previous__, []);
    this.__flush__();
    if (this.__unmatchedLifetimes__ === 0)
      return this.__seal__(this.__previous__.replace(this.__root__, []), []);
    const departed: InstanceId[] = [];
    let cursor = 0;
    for (const [, { start, end }] of this.__claims__.entries()) {
      for (const instance of this.__previous__.range(cursor, start)) departed.push(instance);
      cursor = end;
    }
    for (const instance of this.__previous__.range(cursor)) departed.push(instance);
    return this.__seal__(this.__previous__.replace(this.__root__, departed), departed);
  }

  /**
   * Keep only the selected order after its difference has been computed.
   * @param order - Sealed first-publication order
   * @param departed - Prior-order lifetime deletions for this Solve
   * @returns The completed order and one transient deletion stream.
   */
  private __seal__(order: PublicationOrder, departed: readonly InstanceId[]) {
    this.__previous__ = this.__completed__ = order;
    this.__root__ = undefined;
    this.__claims__ = new CheckpointRadix();
    this.__born__.clear();
    this.__reached__ = [];
    this.__rankedInstance__ = this.__rankedPosition__ = undefined;
    return { order, departed };
  }

  /**
   * Resolve a lifetime's rank in the predecessor once for its consecutive membership tests and append.
   * @param instance - Lifetime being visited or published
   * @returns Its predecessor rank, or absence when it is new to this order.
   */
  private __priorRank__(instance: InstanceId): number | undefined {
    if (this.__rankedInstance__ !== instance) {
      this.__rankedInstance__ = instance;
      this.__rankedPosition__ = this.__previous__.position(instance);
    }
    return this.__rankedPosition__;
  }

  /**
   * Merge adjacent claims when they arrive in predecessor order.
   * @param start - Included prior rank
   * @param end - Excluded prior rank
   * @returns Nothing. The interval becomes visible in the membership prefix.
   */
  private __claim__(start: number, end: number): void {
    this.__unmatchedLifetimes__ -= end - start;
    const prior = start === 0 ? undefined : this.__claims__.through(rankKey(start - 1));
    const merged = prior?.end === start ? prior.start : start;
    this.__claims__ = this.__claims__.with(rankKey(merged), { start: merged, end });
  }

  /** @returns Nothing. Pending individual visits become one balanced batch. */
  private __flush__(): void {
    if (!this.__reached__.length) return;
    this.__root__ = joinPublication(this.__root__, buildPublication(this.__reached__));
    this.__reached__ = [];
  }
}
