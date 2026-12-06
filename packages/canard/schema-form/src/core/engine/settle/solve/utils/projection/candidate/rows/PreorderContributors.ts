import { CheckpointRadix } from './CheckpointRadix';

/** One eligible contribution at an exact preorder position. */
interface Contribution<Value> {
  readonly key: string;
  readonly value: Value;
  readonly preferred: boolean;
  readonly ordinal: string;
}

/** All occurrences of one key and its live winners. */
interface Contributors<Value> {
  readonly all: CheckpointRadix<Contribution<Value>>;
  readonly preferred: CheckpointRadix<Contribution<Value>>;
}

/**
 * Order numeric positions by their exact UTF-16 keys.
 * @param ordinal - Safe integer position in the traversal
 * @returns The fixed-width key for the preorder position.
 */
function ordinalKey(ordinal: number): string {
  return String(ordinal).padStart(16, '0');
}

/** A sealed winner map and its editor for a newly visited preorder prefix. */
export class PreorderContributors<Value> extends Map<string, Value> {
  private __keys__: CheckpointRadix<Contribution<Value> | Contributors<Value>>;
  private __positions__: CheckpointRadix<Contribution<Value>>;
  private __priorPositions__: CheckpointRadix<Contribution<Value>> | undefined;
  private __firsts__: CheckpointRadix<string>;
  private readonly __isDetached__: boolean;
  private __ordinal__ = -1;
  private __boundary__ = '';
  private __pending__ = false;
  private __bindValue__: ((claim: Contribution<Value>) => Value) | undefined;

  /**
   * Open a visible prefix over shared contributor pages.
   * @param previous - Sealed predecessor whose pages may be reused
   * @param visible - Whether to expose the predecessor boundary immediately
   * @param isDetached - Whether the editor starts empty and reads the predecessor only for the
   *   intervals it forwards. Every reader stops at the boundary, before which an editor that has not
   *   forwarded holds only its own records, so both starts expose the same winners there.
   * @returns An editor or sealed prefix at the requested boundary.
   */
  constructor(previous?: PreorderContributors<Value>, visible = false, isDetached = false) {
    super();
    const shared = isDetached ? undefined : previous;
    this.__isDetached__ = isDetached;
    this.__keys__ = shared?.__keys__ ?? new CheckpointRadix();
    this.__priorPositions__ = visible ? undefined : previous?.__positions__;
    this.__positions__ = shared?.__positions__ ?? new CheckpointRadix();
    this.__firsts__ = shared?.__firsts__ ?? new CheckpointRadix();
    if (visible && previous) {
      this.__ordinal__ = previous.__ordinal__;
      this.__boundary__ = previous.__boundary__;
    }
  }

  /**
   * Advance once for the next preorder occurrence.
   * @returns Nothing. The previous unfilled position is withdrawn.
   */
  enter(): void {
    if (this.__pending__) this.__record__(undefined);
    this.__ordinal__++;
    this.__pending__ = true;
  }

  /**
   * Expose the next certified unchanged positions of the selected predecessor.
   * @param count - Number of consecutive positions retaining their contributions
   * @returns Nothing. The visible winners and order reach the interval's end.
   */
  advance(count: number): void {
    if (this.__pending__) this.__record__(undefined);
    this.__ordinal__ += count;
    this.__boundary__ = ordinalKey(this.__ordinal__);
  }

  /**
   * Append a prior interval at the current visible preorder boundary.
   * @param from - First predecessor ordinal
   * @param count - Number of ordered positions being forwarded
   * @param occurrenceKey - Whether a contribution is keyed by its preorder ordinal
   * @param keepPrior - Whether the current operation still publishes this channel in the interval
   * @returns Nothing. Shifted occupied contributions keep their exact precedence.
   */
  advanceFrom(from: number, count: number, occurrenceKey = false, keepPrior = true): void {
    // A detached editor does not hold the predecessor's positions, so it copies them.
    if (keepPrior && !this.__isDetached__ && from === this.__ordinal__ + 1) { this.advance(count); return; }
    if (this.__pending__) this.__record__(undefined);
    const start = this.__ordinal__ + 1;
    for (const [position] of this.__positions__.entries(ordinalKey(start), ordinalKey(start + count)))
      this.__replaceAt__(position, undefined);
    for (const [, claim] of keepPrior ? this.__priorPositions__?.entries(ordinalKey(from), ordinalKey(from + count)) ?? [] : []) {
      const position = Number(claim.ordinal) + start - from;
      const ordinal = ordinalKey(position);
      this.__replaceAt__(ordinal, { ...claim, ordinal, key: occurrenceKey ? String(position) : claim.key });
    }
    this.advance(count);
  }

  /**
   * Observe the value at this version's occurrence without changing its ordered contribution.
   * @param bind - Version-local binding applied to each visible winner
   * @returns Nothing. Key identities, size and precedence remain fixed.
   */
  bindValues(bind: (claim: Contribution<Value>) => Value): void {
    this.__bindValue__ = bind;
  }

  /**
   * Enumerate the actual occurrences in a selected interval.
   * @param from - First included preorder position
   * @param until - First excluded preorder position
   * @returns Contributions at occupied positions in the visible prefix.
   */
  *readRange(from: number, until: number): IterableIterator<readonly [number, Value]> {
    for (const [position, { value }] of this.__positions__.entries(ordinalKey(from), ordinalKey(until))) {
      if (position > this.__boundary__) return;
      yield [Number(position), value];
    }
  }

  /**
   * Supply one ordered contribution while retaining its dormant alternatives.
   * @param key - Exact grouped key for the contribution
   * @param value - Value supplied by this occurrence
   * @param preferred - Whether to select the occurrence ahead of dormant alternatives
   * @returns This map, with the new occurrence visible.
   */
  set(key: string, value: Value, preferred = true): this {
    this.__record__({
      key,
      value,
      preferred,
      ordinal: ordinalKey(this.__ordinal__),
    });
    return this;
  }

  /**
   * Withdraw the occurrences of a retired key in this version.
   * @param key - Exact binding whose lifetime is no longer retained
   * @returns Nothing. Its older claims cannot become visible again.
   */
  withdraw(key: string): void {
    const bucket = this.__keys__.get(key);
    if (!bucket) return;
    if ('ordinal' in bucket) this.__replaceAt__(bucket.ordinal, undefined);
    else for (const [position] of bucket.all.entries()) this.__replaceAt__(position, undefined);
  }

  /**
   * Close the complete traversed prefix.
   * @returns This map after withdrawing every position beyond the final visit.
   */
  finish(): this {
    if (this.__pending__) this.__record__(undefined);
    for (const [position] of this.__positions__.entries(ordinalKey(this.__ordinal__ + 1)))
      this.__replaceAt__(position, undefined);
    this.__priorPositions__ = undefined;
    return this;
  }

  /**
   * Pin the currently visible prefix for another reader.
   * @returns A separate map sharing immutable contributor pages.
   */
  snapshot(): PreorderContributors<Value> {
    return new PreorderContributors(this, true);
  }

  /**
   * Count distinct visible keys in the prefix.
   * @returns The exact number at the current preorder boundary.
   */
  get size(): number {
    return this.__firsts__.countThrough(this.__boundary__);
  }

  /**
   * Resolve the latest live value or first dormant value up to the boundary.
   * @param key - Exact grouped key in the contributor map
   * @returns The visible winner or absence.
   */
  get(key: string): Value | undefined {
    const winner = this.readWinner(key);
    return winner && (this.__bindValue__ ? this.__bindValue__(winner) : winner.value);
  }

  /**
   * Read the precise last visible live contribution or first dormant one.
   * @param key - Exact grouped key in the contributor map
   * @returns The winner including the position that made it visible.
   */
  readWinner(key: string): Contribution<Value> | undefined {
    const bucket = this.__keys__.get(key);
    if (!bucket) return undefined;
    const first = 'ordinal' in bucket ? bucket : bucket.all.first();
    if (!first || first.ordinal > this.__boundary__) return undefined;
    return 'all' in bucket ? bucket.preferred.through(this.__boundary__) ?? first : first;
  }

  /** @returns Every eligible occurrence in the current prefix, including alternate contributions. */
  *claims(): IterableIterator<Contribution<Value>> {
    for (const [position, claim] of this.__positions__.entries()) {
      if (position > this.__boundary__) return;
      yield claim;
    }
  }

  /**
   * Test whether the first occurrence is visible.
   * @param key - Exact grouped key in the contributor map
   * @returns Whether the map has the key even if its value is undefined.
   */
  has(key: string): boolean {
    return this.readWinner(key) !== undefined;
  }

  /**
   * Enumerate keys by their first visible positions.
   * @returns An iterator in first-insertion order.
   */
  *keys(): MapIterator<string> {
    for (const [ordinal, key] of this.__firsts__.entries()) {
      if (ordinal > this.__boundary__) return;
      yield key;
    }
  }

  /**
   * Enumerate visible winners by their first positions.
   * @returns An iterator over keys and winners in first-insertion order.
   */
  *entries(): MapIterator<[string, Value]> {
    for (const key of this.keys()) {
      const winner = this.readWinner(key);
      if (!winner) throw new Error('Missing preorder contribution');
      yield [key, this.__bindValue__ ? this.__bindValue__(winner) : winner.value];
    }
  }

  /**
   * Enumerate values in first-insertion order.
   * @returns An iterator over the values of the visible winners.
   */
  *values(): MapIterator<Value> {
    for (const [, value] of this.entries()) yield value;
  }

  /**
   * Expose the ordered map iterator.
   * @returns The same iterator as entries.
   */
  [Symbol.iterator](): MapIterator<[string, Value]> {
    return this.entries();
  }

  /**
   * Visit every visible winner with map callback semantics.
   * @param callback - Visitor receiving the value, key, and this map
   * @param receiver - Optional this value supplied to the visitor
   * @returns Nothing. Callbacks run in first-insertion order.
   */
  forEach(callback: (value: Value, key: string, map: Map<string, Value>) => void,
    receiver?: unknown): void {
    for (const [key, value] of this.entries()) callback.call(receiver, value, key, this);
  }

  /**
   * Publish the occurrence at the current preorder boundary.
   * @param next - Contribution at the current position or undefined for withdrawal
   * @returns Nothing. The pending position advances with its recorded fact.
   */
  private __record__(next: Contribution<Value> | undefined): void {
    this.__boundary__ = next?.ordinal ?? ordinalKey(this.__ordinal__);
    this.__replaceAt__(this.__boundary__, next);
    this.__pending__ = false;
  }

  /**
   * Change a single occurrence and its key buckets.
   * @param position - Exact preorder key to edit
   * @param next - Replacement contribution or undefined for withdrawal
   * @returns Nothing. Equal facts share all directory pages.
   */
  private __replaceAt__(position: string, next: Contribution<Value> | undefined): void {
    const previous = this.__positions__.get(position);
    if (previous?.key === next?.key && previous?.preferred === next?.preferred &&
      Object.is(previous?.value, next?.value)) return;
    if (previous && previous.key !== next?.key)
      this.__replaceKey__(previous.key, position, undefined);
    if (next) this.__replaceKey__(next.key, position, next);
    this.__positions__ = this.__positions__.with(position, next);
  }

  /**
   * Update a key bucket and its first-position lookup.
   * @param key - Exact key whose occurrences are grouped
   * @param position - Preorder coordinate of the edited occurrence
   * @param next - Replacement contribution or undefined for withdrawal
   * @returns Nothing. The first-position index changes when its owner changes.
   */
  private __replaceKey__(key: string, position: string, next: Contribution<Value> | undefined): void {
    const prior = this.__keys__.get(key);
    if (!prior || ('ordinal' in prior && prior.ordinal === position)) {
      this.__replaceFirst__(key, prior?.ordinal, next?.ordinal);
      this.__keys__ = this.__keys__.with(key, next);
      return;
    }
    const oldAll = 'all' in prior ? prior.all :
      new CheckpointRadix<Contribution<Value>>().with(prior.ordinal, prior);
    const oldPreferred = 'all' in prior ? prior.preferred :
      prior.preferred ? oldAll : new CheckpointRadix<Contribution<Value>>();
    const all = oldAll.with(position, next);
    const eligible = next?.preferred ? next : undefined;
    const preferred = oldPreferred === oldAll && next === eligible
      ? all : oldPreferred.with(position, eligible);
    const first = all.first();
    this.__replaceFirst__(key, oldAll.first()?.ordinal, first?.ordinal);
    this.__keys__ = this.__keys__.with(key, all.size > 1 ? { all, preferred } : first);
  }

  /**
   * Reposition the exact first insertion of one visible key.
   * @param key - Key whose ordered position is tracked
   * @param before - Previous first claim at that key
   * @param after - New first claim or absence once the key is withdrawn
   * @returns Nothing. Equal coordinates preserve the ordered index.
   */
  private __replaceFirst__(key: string, before: string | undefined, after: string | undefined): void {
    if (before === after) return;
    if (before !== undefined) this.__firsts__ = this.__firsts__.with(before, undefined);
    if (after !== undefined) this.__firsts__ = this.__firsts__.with(after, key);
  }
}
