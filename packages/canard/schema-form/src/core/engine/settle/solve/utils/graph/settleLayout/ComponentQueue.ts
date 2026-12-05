import type { ComponentEntry, ComponentRetryReason } from './relations/componentEntries';
import { readComponentRank } from './relations/readComponentRank';

/** Earliest evidence that required an entry in this layout. */
export type ComponentReach =
  | 'source or key journal'
  | 'relation journal'
  | 'no completed predecessor'
  | 'changed predecessor'
  | 'blocked predecessor'
  | ComponentRetryReason;

/** One ready component and its installed relation coordinates. */
interface ReadyComponent {
  /** Authored ordinal of the first member. */
  readonly ordinal: number;
  /** Installed canonical completion position. */
  readonly rank: number;
  /** Why this component entered the queue. */
  readonly reach: ComponentReach;
}

/** Readiness belongs to one layout. Each reached component enters it once. */
export class ComponentQueue {
  private readonly __ready__: ReadyComponent[] = [];
  private readonly __reached__ = new Set<number>();
  private __memberCount__ = 0;

  /**
   * Borrow completion positions and membership from the current relation.
   * @param __entries__ - Departures from ordinal completion positions
   * @param __width__ - Logical number of occurrence addresses
   */
  constructor(
    private readonly __entries__: readonly (ComponentEntry | undefined)[],
    private readonly __width__: number,
  ) {}

  /** Whether every occurrence has been reached by an initial readiness seed. */
  get isComplete(): boolean { return this.__memberCount__ === this.__width__; }

  /**
   * Reach a component by any of its members.
   * @param member - Ordinal of the reached reader
   * @param reach - First evidence that made this entry necessary
   */
  enqueue(member: number, reach: ComponentReach): void {
    const entry = this.__entries__[member];
    const ordinal = typeof entry === 'object' ? entry.members[0] : member;
    if (this.__reached__.has(ordinal)) return;
    this.__reached__.add(ordinal);
    this.__memberCount__ += typeof entry === 'object' ? entry.members.length : 1;
    const ready = { ordinal, rank: readComponentRank(entry, member, this.__width__), reach };
    const heap = this.__ready__;
    let position = heap.length;
    while (position > 0) {
      const parent = (position - 1) >>> 1;
      if (!this.__precedes__(ready, heap[parent])) break;
      heap[position] = heap[parent];
      position = parent;
    }
    heap[position] = ready;
  }

  /** Return the next ready component in authored member order, if one remains. */
  take(): { readonly members: readonly number[]; readonly reach: ComponentReach } | undefined {
    const heap = this.__ready__;
    const first = heap[0];
    if (!first) return undefined;
    const last = heap.pop();
    if (heap.length > 0 && last) {
      let position = 0;
      for (let child = 1; child < heap.length; child = 2 * position + 1) {
        if (child + 1 < heap.length && this.__precedes__(heap[child + 1], heap[child])) child++;
        if (!this.__precedes__(heap[child], last)) break;
        heap[position] = heap[child];
        position = child;
      }
      heap[position] = last;
    }
    const entry = this.__entries__[first.ordinal];
    return { members: typeof entry === 'object' ? entry.members : [first.ordinal], reach: first.reach };
  }

  /** Earlier canonical completions run before their readers. */
  private __precedes__(left: ReadyComponent, right: ReadyComponent): boolean {
    return left.rank < right.rank;
  }
}
