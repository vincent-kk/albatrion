import type { InstanceId } from '../../../types/address';
import type { CheckpointVersion } from '../projection/candidate/rows/CheckpointRows';
import { PreorderContributors } from '../projection/candidate/rows/PreorderContributors';
import { PublicationDirectory } from '../projection/candidate/rows/PublicationDirectory';
import type { ProjectedField } from '../../types/projectedField';
import { readBorrowedPathOwners } from './utils/readBorrowedPathOwners';
import { readPublicationInterval } from './utils/readPublicationInterval';

/** A forwarded path directory occupies the same prefix as its live publication interval. */
interface BorrowedPathInterval {
  readonly from: number;
  readonly until: number;
  readonly preorder: number;
}

/** Address winners blend Solve-local edits and ordered sealed publication intervals. */
export class BorrowedPaths extends PreorderContributors<InstanceId> {
  private readonly __ranges__: BorrowedPathInterval[] = [];

  /**
   * Start a Solve-local path directory without retaining a second index across operations.
   * @param __prior__ - Selected predecessor whose live rows back borrowed keys
   * @param __root__ - Current lookup routes to named and positioned child occurrences
   */
  constructor(
    private readonly __prior__: CheckpointVersion | undefined,
    private readonly __root__: ProjectedField,
  ) {
    super();
  }

  /**
   * Release the path claims of the next visible part of a certified interval.
   * @param from - First published position, inclusive
   * @param until - Last published position, exclusive
   * @param preorder - Preorder boundary at which this segment became visible
   * @returns Nothing. Prefix queries can now see the appended path winners.
   */
  expose(from: number, until: number, preorder: number): void {
    if (from < until) this.__ranges__.push({ from, until, preorder });
  }

  /**
   * Compare visited and borrowed claims at the visible preorder boundary.
   * @param key - Formatted data pointer
   * @returns The last live winner or the first dormant claim when no live one exists.
   */
  get(key: string): InstanceId | undefined {
    const visited = this.readWinner(key);
    const prior = this.__prior__;
    if (!prior || !this.__ranges__.length) return visited?.value;
    let latest = -1;
    let borrowed: InstanceId | undefined;
    let boundary = -1;
    for (const instance of readBorrowedPathOwners(this.__root__, key)) {
      const position = PublicationDirectory.position(prior.live.pages.read(instance));
      if (position === undefined || position <= latest) continue;
      const range = readPublicationInterval(this.__ranges__, position);
      if (range) {
        latest = position;
        boundary = range.preorder;
        borrowed = instance;
      }
    }
    return borrowed !== undefined && (!visited?.preferred || Number(visited.ordinal) < boundary)
      ? borrowed : visited?.value;
  }

  /**
   * Test presence using the same prefix winner as a keyed read.
   * @param key - Formatted data pointer
   * @returns Whether some visible occurrence claims the address.
   */
  has(key: string): boolean {
    return this.get(key) !== undefined;
  }

  /** @returns The exact number of distinct path keys. */
  get size(): number {
    return this.__ranges__.length ? this.__materialize__().size : super.size;
  }

  /** @returns The first-insertion order of the visible path keys. */
  keys(): MapIterator<string> {
    return this.__ranges__.length ? this.__materialize__().keys() : super.keys();
  }

  /** @returns The visible winners in first-insertion order. */
  values(): MapIterator<InstanceId> {
    return this.__ranges__.length ? this.__materialize__().values() : super.values();
  }

  /** @returns Visible key/winner pairs in first-insertion order. */
  entries(): MapIterator<[string, InstanceId]> {
    return this.__ranges__.length ? this.__materialize__().entries() : super.entries();
  }

  /** @returns The same key/winner pairs as an explicit entry read. */
  [Symbol.iterator](): MapIterator<[string, InstanceId]> {
    return this.entries();
  }

  /**
   * Deliver every path winner with native Map callback semantics.
   * @param callback - Observer of the visible winner and its exact key
   * @param receiver - Explicit observer receiver
   * @returns Nothing. The third callback argument is this directory.
   */
  forEach(callback: (value: InstanceId, key: string, map: Map<string, InstanceId>) => void, receiver?: unknown): void {
    for (const [key, value] of this.entries()) callback.call(receiver, value, key, this);
  }

  /**
   * Merge only when an observer explicitly enumerates this Solve's path directory.
   * @returns A native map carrying first insertion and last live precedence.
   */
  private __materialize__(): Map<string, InstanceId> {
    const values = new Map<string, InstanceId>();
    const prior = this.__prior__;
    const ranges = this.__ranges__;
    let next = 0;
    const flush = (before: number) => {
      while (prior && ranges[next] && ranges[next].preorder < before) {
        const { from, until } = ranges[next++];
        for (let position = from; position < until; position++) {
          const instance = prior.order.read(position);
          const address = instance === undefined ? undefined : prior.live.read(instance);
          const reading = address === undefined ? undefined : prior.rows.read(address)?.reading;
          if (reading) values.set(reading.context.dataPath, reading.instance);
        }
      }
    };
    for (const { key, preferred, value, ordinal } of this.claims()) {
      flush(Number(ordinal));
      if (preferred || !values.has(key)) values.set(key, value);
    }
    flush(Infinity);
    return values;
  }
}
