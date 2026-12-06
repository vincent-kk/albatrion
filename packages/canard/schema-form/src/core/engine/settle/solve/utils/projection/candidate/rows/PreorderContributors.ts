import type { PageEditor } from '../../../checkpoint/PageEditor';
import { PageVersion } from '../../../checkpoint/PageVersion';
import { KeyDirectory } from './KeyDirectory';
import { buildPublication } from './utils/publication/buildPublication';
import { createPublicationGap } from './utils/publication/createPublicationGap';
import { joinPublication } from './utils/publication/joinPublication';
import { PublicationLinks } from './utils/publication/PublicationLinks';
import type { PublicationBranch, PublicationNode } from './utils/publication/PublicationNode';
import { PublicationSlot } from './utils/publication/PublicationSlot';
import { publicationSize } from './utils/publication/publicationSize';
import { publicationWidth } from './utils/publication/publicationWidth';
import { readPublicationAt } from './utils/publication/readPublicationAt';
import { readPublicationEntries } from './utils/publication/readPublicationEntries';
import { slicePublication } from './utils/publication/slicePublication';

/** One eligible contribution, placed at one preorder position by the handle `id`. */
export interface Contribution<Value> {
  readonly id: number;
  readonly key: string;
  readonly value: Value;
  readonly preferred: boolean;
}

/** A predecessor interval placed at `start` in the current sequence. */
interface Forward {
  readonly from: number;
  readonly count: number;
  readonly start: number;
}

/** @param ids - Handles of one key in position order. @returns The last preferred one, else the first. */
function readWinnerId(ids: readonly number[], claim: (id: number) => Contribution<unknown> | undefined): number | undefined {
  for (let index = ids.length - 1; index >= 0; index--) if (claim(ids[index])?.preferred) return ids[index];
  return ids[0];
}

/**
 * A preorder sequence of contributions and the winner of each key.
 * A sealed version holds the sequence (a rope of handle ids with holes), the handles by id, their parent links
 * and, unless the channel is keyed by its own positions, the handles of each key in position order. An editor
 * builds the next version left to right: a visited position always gets a fresh handle, and a predecessor
 * handle enters the new version only through a forwarded interval, sliced from the predecessor's sequence.
 */
export class PreorderContributors<Value> extends Map<string, Value> {
  private __sequence__: PublicationNode | undefined;
  private __handles__: PageVersion<Contribution<Value>>;
  private __links__: PublicationLinks;
  private __keys__: KeyDirectory<readonly number[]>;
  /** Keys with two or more handles: the only ones a reordering of forwarded intervals can reorder. */
  private __multiple__: KeyDirectory<true>;
  /** An editor's handle store, opened from the predecessor's: fresh claims are written here at once. */
  private __handleEditor__: PageEditor<Contribution<Value>> | undefined;
  private readonly __positional__: boolean;
  private __previous__: PreorderContributors<Value> | undefined;
  /**
   * The latest editor opened from this sealed version. While it edits, it holds this version's ids as
   * occupied, so this version may allocate or free none. An editor dropped without finish keeps the
   * version locked until a newer successor replaces it.
   */
  private __successor__: PreorderContributors<Value> | undefined;
  private __isEditing__: boolean;
  private __root__: PublicationNode | undefined;
  private __pieces__: PublicationNode[] = [];
  private __ordinal__ = -1;
  private __pending__ = false;
  private __fresh__ = new Map<number, { readonly claim: Contribution<Value>; readonly position: number }>();
  private __freshByKey__ = new Map<string, number[]>();
  private __forwards__: Forward[] = [];
  private __isMonotonic__ = true;
  private __overwritten__ = new Set<number>();
  /** Predecessor handles in the kept intervals, overwritten ones included. */
  private __keptSize__ = 0;
  private __bindValue__: ((claim: Contribution<Value>) => Value) | undefined;

  /**
   * Open an editor over a sealed predecessor, or pin a sealed version for another reader.
   * @param previous - Sealed predecessor whose sequence intervals may be forwarded
   * @param visible - Whether to pin `previous` itself instead of editing its successor
   * @param positional - Whether keys are the occurrences' own positions, so no key directory is kept;
   *   inherited from the predecessor when it is given
   * @returns An editor or a sealed version.
   * @throws Error when `previous` is still being edited.
   */
  constructor(previous?: PreorderContributors<Value>, visible = false, positional = false) {
    super();
    if (previous?.__isEditing__) throw new Error('A preorder contributor editor starts from a sealed version');
    this.__positional__ = previous?.__positional__ ?? positional;
    this.__isEditing__ = !visible;
    this.__previous__ = visible ? undefined : previous;
    if (!visible && previous) previous.__successor__ = this;
    this.__sequence__ = visible ? previous?.__sequence__ : undefined;
    this.__handles__ = (visible && previous?.__handles__) || new PageVersion<Contribution<Value>>(undefined, true);
    // Predecessor ids stay occupied until finish, so a fresh id never meets a forwarded handle.
    this.__handleEditor__ = visible ? undefined : (previous?.__handles__ ?? this.__handles__).edit();
    this.__links__ = (visible && previous?.__links__) || new PublicationLinks();
    this.__keys__ = (visible && previous?.__keys__) || new KeyDirectory<readonly number[]>();
    this.__multiple__ = (visible && previous?.__multiple__) || new KeyDirectory<true>();
    if (visible && previous) this.__ordinal__ = previous.__ordinal__;
  }

  /**
   * Advance once for the next preorder occurrence.
   * @returns Nothing. The previous unfilled position becomes a hole.
   * @throws Error on a sealed version, whose sequence only `set`, `withdraw` and a successor change.
   */
  enter(): void {
    if (!this.__isEditing__) throw new Error('A sealed preorder contributor version enters no position');
    if (this.__pending__) this.__placeHole__(1);
    this.__ordinal__++;
    this.__pending__ = true;
  }

  /**
   * Append a predecessor interval at the current visible preorder boundary.
   * @param from - First predecessor position
   * @param count - Number of ordered positions being forwarded
   * @param keepPrior - Whether the current operation still publishes this channel in the interval
   * @returns Nothing. The interval's handles keep their predecessor order; without `keepPrior` it is holes.
   * @throws Error on a sealed version, or when a kept interval overlaps one already forwarded in this version.
   */
  advanceFrom(from: number, count: number, keepPrior = true): void {
    if (!this.__isEditing__) throw new Error('A sealed preorder contributor version forwards no interval');
    if (this.__pending__) this.__placeHole__(1);
    if (count <= 0) return;
    const previous = this.__previous__;
    if (!keepPrior || !previous) {
      this.__placeHole__(count);
      return;
    }
    if (this.__forwards__.some((forward) => from < forward.from + forward.count && forward.from < from + count))
      throw new Error('A predecessor interval is forwarded twice');
    const last = this.__forwards__.at(-1);
    this.__isMonotonic__ &&= !last || last.from + last.count <= from;
    const start = this.__ordinal__ + 1;
    this.__forwards__.push({ from, count, start });
    const piece = slicePublication(previous.__sequence__, from, from + count);
    this.__keptSize__ += publicationSize(piece);
    const width = publicationWidth(piece);
    this.__flush__();
    this.__root__ = joinPublication(joinPublication(this.__root__, piece),
      width < count ? createPublicationGap(count - width) : undefined);
    this.__ordinal__ += count;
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
    for (const [position, id] of readPublicationEntries(this.__visible__(), from, until)) {
      const claim = this.__claim__(id);
      if (claim) yield [position, claim.value];
    }
  }

  /**
   * Supply one ordered contribution while retaining its dormant alternatives.
   * Without a pending position the contribution replaces the one at the last position.
   * @param key - Exact grouped key for the contribution
   * @param value - Value supplied by this occurrence
   * @param preferred - Whether to select the occurrence ahead of dormant alternatives
   * @returns This map, with the new occurrence visible.
   * @throws Error before any position was entered, or on a sealed version while a successor opened from it is editing.
   */
  set(key: string, value: Value, preferred = true): this {
    if (this.__ordinal__ < 0) throw new Error('A preorder contribution needs an entered position');
    if (!this.__isEditing__) {
      this.__overwriteSealed__(key, value, preferred);
      return this;
    }
    if (!this.__handleEditor__) throw new Error('A preorder contributor editor holds its handle store');
    const claim = this.__allocate__(this.__handleEditor__, key, value, preferred);
    if (!this.__pending__) this.__dropLast__();
    this.__pending__ = false;
    this.__place__(claim);
    return this;
  }

  /**
   * Withdraw the occurrences of a retired key in this sealed version.
   * @param key - Exact binding whose lifetime is no longer retained
   * @returns Nothing. Its positions become holes, so no successor can forward it again.
   * @throws Error while the version is still being edited, or while a successor opened from it is.
   */
  withdraw(key: string): void {
    if (this.__isEditing__) throw new Error('Only a sealed preorder contributor version withdraws a key');
    this.__assertNoEditingSuccessor__();
    const ids = this.__idsOf__(key);
    if (!ids.length) return;
    let sequence = this.__sequence__;
    // Positions are read from the sealed links before any of them change; a hole keeps every width.
    for (const id of ids) {
      const position = this.__position__(id);
      if (position === undefined) continue;
      sequence = joinPublication(joinPublication(slicePublication(sequence, 0, position), createPublicationGap(1)),
        slicePublication(sequence, position + 1, publicationWidth(sequence)));
    }
    const handles = this.__handles__.edit();
    const links = this.__links__.edit();
    this.__reseal__(this, sequence, () => false, handles, links);
    this.__sequence__ = sequence;
    this.__handles__ = handles.seal();
    this.__links__ = links.seal();
    if (!this.__positional__) {
      const keys = this.__keys__.edit();
      const multiple = this.__multiple__.edit();
      keys.write(key, undefined);
      multiple.write(key, undefined);
      this.__keys__ = keys.seal();
      this.__multiple__ = multiple.seal();
    }
  }

  /**
   * Close the complete traversed prefix.
   * @returns This map, sealed: every predecessor position that was not forwarded is dropped.
   */
  finish(): this {
    if (this.__pending__) this.__placeHole__(1);
    if (!this.__isEditing__) return this;
    this.__flush__();
    const sequence = this.__root__;
    const previous = this.__previous__;
    // Forwarded intervals are disjoint, so the recorded sizes choose the seal before any walk.
    const kept = this.__keptSize__ - this.__overwritten__.size;
    const dropped = publicationSize(previous?.__sequence__) - kept;
    if (!previous || kept < dropped) this.__sealFromSequence__(sequence);
    else this.__sealFromPrevious__(previous, sequence);
    this.__sequence__ = sequence;
    this.__isEditing__ = false;
    this.__previous__ = this.__root__ = undefined;
    this.__pieces__ = [];
    this.__fresh__ = new Map();
    this.__freshByKey__ = new Map();
    this.__forwards__ = [];
    this.__overwritten__ = new Set();
    this.__keptSize__ = 0;
    this.__handleEditor__ = undefined;
    return this;
  }

  /**
   * Pin this sealed version for another reader.
   * @returns A separate map sharing immutable sequence, handle, link and key pages.
   */
  snapshot(): PreorderContributors<Value> {
    return new PreorderContributors(this, true);
  }

  /**
   * Count distinct visible keys in the prefix.
   * @returns The exact number at the current preorder boundary.
   */
  get size(): number {
    if (!this.__isEditing__)
      return this.__positional__ ? publicationSize(this.__sequence__) : this.__keys__.size;
    let size = 0;
    for (const _ of this.keys()) size++;
    return size;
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
   * @returns The winner, whose position `readPosition` resolves.
   */
  readWinner(key: string): Contribution<Value> | undefined {
    const id = readWinnerId(this.__idsOf__(key), (candidate) => this.__claim__(candidate));
    return id === undefined ? undefined : this.__claim__(id);
  }

  /**
   * Resolve the position of a contribution in this sealed version by walking its parent links.
   * @param claim - A contribution of this version
   * @returns Its preorder position, or absence when it does not belong to this version.
   */
  readPosition(claim: Contribution<Value>): number | undefined {
    // Ids are reissued, so a contribution of another version may share an id with one of this version.
    return this.__handles__.read(claim.id) === claim ? this.__position__(claim.id) : undefined;
  }

  /**
   * Read every contribution of one key in this sealed version.
   * @param key - Exact grouped key in the contributor map
   * @returns Its contributions in position order; each position comes from `readPosition`
   */
  readClaims(key: string): Contribution<Value>[] {
    const claims: Contribution<Value>[] = [];
    for (const id of this.__idsOf__(key)) {
      const claim = this.__claim__(id);
      if (claim) claims.push(claim);
    }
    return claims;
  }

  /**
   * Enumerate the contributions in a selected interval with their positions.
   * @param from - First included preorder position
   * @param until - First excluded preorder position
   * @returns Positions and contributions at occupied positions in the visible prefix
   */
  *readClaimRange(from: number, until: number): IterableIterator<readonly [number, Contribution<Value>]> {
    for (const [position, id] of readPublicationEntries(this.__visible__(), from, until)) {
      const claim = this.__claim__(id);
      if (claim) yield [position, claim];
    }
  }

  /** @returns Every eligible occurrence in the current prefix, including alternate contributions. */
  *claims(): IterableIterator<Contribution<Value>> {
    for (const [, id] of readPublicationEntries(this.__visible__(), 0, Infinity)) {
      const claim = this.__claim__(id);
      if (claim) yield claim;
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
   * Enumerate keys by their first visible positions, in one walk of the sequence.
   * @returns An iterator in first-insertion order.
   */
  *keys(): MapIterator<string> {
    const seen = new Set<string>();
    for (const [position, id] of readPublicationEntries(this.__visible__(), 0, Infinity)) {
      const key = this.__positional__ ? String(position) : this.__claim__(id)?.key;
      if (key === undefined || seen.has(key)) continue;
      seen.add(key);
      yield key;
    }
  }

  /**
   * Enumerate visible winners by their first positions.
   * @returns An iterator over keys and winners in first-insertion order.
   */
  *entries(): MapIterator<[string, Value]> {
    // One walk: a key's winner is its last preferred handle, else its first, and a key keeps the
    // insertion slot of its first handle.
    const winners = new Map<string, Contribution<Value>>();
    for (const [position, id] of readPublicationEntries(this.__visible__(), 0, Infinity)) {
      const claim = this.__claim__(id);
      if (!claim) continue;
      const key = this.__positional__ ? String(position) : claim.key;
      if (!winners.has(key) || claim.preferred) winners.set(key, claim);
    }
    for (const [key, winner] of winners) yield [key, this.__bindValue__ ? this.__bindValue__(winner) : winner.value];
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

  /** @returns The visible sequence: the sealed one, or the editor's placed prefix. */
  private __visible__(): PublicationNode | undefined {
    if (!this.__isEditing__) return this.__sequence__;
    this.__flush__();
    return this.__root__;
  }

  /**
   * @param id - A handle of this version or of the editor's predecessor
   * @returns Its contribution.
   */
  private __claim__(id: number): Contribution<Value> | undefined {
    return this.__fresh__.get(id)?.claim ?? (this.__isEditing__
      ? this.__previous__?.__handles__.read(id) : this.__handles__.read(id));
  }

  /**
   * Visible handles of one key in position order.
   * @param key - Exact grouped key
   * @returns Fresh and forwarded handles of an editor, or the sealed bucket.
   */
  private __idsOf__(key: string): readonly number[] {
    if (this.__positional__) {
      const id = readPublicationAt(this.__visible__(), Number(key));
      return id === undefined || String(Number(key)) !== key ? [] : [id];
    }
    if (!this.__isEditing__) return this.__keys__.get(key) ?? [];
    const fresh = this.__freshByKey__.get(key) ?? [];
    const prior = this.__forwards__.length ? this.__previous__?.__keys__.get(key) ?? [] : [];
    const forwarded = prior.flatMap((id) => {
      const position = this.__forwardedPosition__(id);
      return position === undefined ? [] : [[position, id] as const];
    });
    if (!forwarded.length) return fresh;
    const placed = [...forwarded, ...fresh.map((id) => [this.__fresh__.get(id)?.position ?? -1, id] as const)];
    return placed.sort((left, right) => left[0] - right[0]).map(([, id]) => id);
  }

  /**
   * Position in the editor's sequence of a predecessor handle, when a forwarded interval placed it.
   * @param id - Predecessor handle
   * @returns Its current position, or absence when it was not forwarded or was overwritten.
   */
  private __forwardedPosition__(id: number): number | undefined {
    if (this.__overwritten__.has(id)) return undefined;
    const rank = this.__previous__?.__position__(id);
    if (rank === undefined) return undefined;
    const forward = this.__forwards__.find(({ from, count }) => rank >= from && rank < from + count);
    return forward && forward.start + rank - forward.from;
  }

  /**
   * Position of a handle in this sealed version, by its parent links.
   * @param id - Handle identity
   * @returns The position, or absence when the handle is not in this version.
   */
  private __position__(id: number): number | undefined {
    if (this.__sequence__ === id) return 0;
    let node: PublicationNode = id;
    let parent = this.__links__.read(id, PublicationSlot.Leaf);
    if (!parent) return undefined;
    let position = 0;
    for (; parent; parent = this.__links__.read(parent.key, parent.slot)) {
      if (parent.right === node) position += publicationWidth(parent.left);
      node = parent;
    }
    return position;
  }

  /**
   * Place a fresh handle at the current position.
   * @param claim - The new contribution
   * @returns Nothing. It is visible from now on.
   */
  private __place__(claim: Contribution<Value>): void {
    this.__fresh__.set(claim.id, { claim, position: this.__ordinal__ });
    if (!this.__positional__) {
      const ids = this.__freshByKey__.get(claim.key);
      if (ids) ids.push(claim.id);
      else this.__freshByKey__.set(claim.key, [claim.id]);
    }
    this.__pieces__.push(claim.id);
  }

  /** @param width - Number of holes. @returns Nothing. They end the placed prefix. */
  private __placeHole__(width: number): void {
    this.__pending__ = false;
    const last = this.__pieces__.at(-1);
    if (last !== undefined && typeof last !== 'number' && 'gap' in last)
      this.__pieces__[this.__pieces__.length - 1] = createPublicationGap(last.gap + width);
    else this.__pieces__.push(createPublicationGap(width));
    this.__ordinal__ += width - 1;
  }

  /** @returns Nothing. The last placed position is removed; a forwarded handle there is dropped. */
  private __dropLast__(): void {
    this.__flush__();
    const id = readPublicationAt(this.__root__, this.__ordinal__);
    this.__root__ = slicePublication(this.__root__, 0, this.__ordinal__);
    if (id === undefined) return;
    const fresh = this.__fresh__.get(id);
    if (!fresh) {
      this.__overwritten__.add(id);
      return;
    }
    this.__fresh__.delete(id);
    this.__handleEditor__?.write(id, undefined);
    const ids = this.__freshByKey__.get(fresh.claim.key);
    if (ids?.at(-1) === id) ids.pop();
  }

  /** @returns Nothing. Pending leaves and holes join the placed prefix as one balanced batch. */
  private __flush__(): void {
    if (!this.__pieces__.length) return;
    const pieces = this.__pieces__;
    this.__pieces__ = [];
    let run: number[] = [];
    for (const piece of pieces) {
      if (typeof piece === 'number') { run.push(piece); continue; }
      this.__root__ = joinPublication(joinPublication(this.__root__, buildPublication(run)), piece);
      run = [];
    }
    this.__root__ = joinPublication(this.__root__, buildPublication(run));
  }

  /**
   * Seal from the new sequence alone: every structure is built from the handles it holds.
   * @param sequence - The completed sequence
   * @returns Nothing. Used when the version keeps fewer predecessor handles than it drops.
   */
  private __sealFromSequence__(sequence: PublicationNode | undefined): void {
    const handles = new PageVersion<Contribution<Value>>(undefined, true).edit();
    const links = new PublicationLinks().edit();
    const keys = new KeyDirectory<readonly number[]>().edit();
    const multiple = new KeyDirectory<true>().edit();
    for (const [, id] of readPublicationEntries(sequence, 0, Infinity)) {
      const claim = this.__claim__(id);
      if (!claim) continue;
      handles.write(id, claim);
      if (this.__positional__) continue;
      const ids = keys.get(claim.key);
      keys.write(claim.key, ids ? [...ids, id] : [id]);
      if (ids) multiple.write(claim.key, true);
    }
    this.__relink__(sequence, links);
    this.__handles__ = handles.seal();
    this.__links__ = links.seal();
    this.__keys__ = keys.seal();
    this.__multiple__ = multiple.seal();
  }

  /**
   * Seal from the predecessor: drop its unkept handles and add the fresh ones.
   * @param previous - Sealed predecessor
   * @param sequence - The completed sequence
   * @returns Nothing. Only keys with a dropped or fresh handle, or every multi-handle key after
   *   intervals were forwarded out of predecessor order, are rewritten.
   */
  private __sealFromPrevious__(previous: PreorderContributors<Value>, sequence: PublicationNode | undefined): void {
    // The editor already holds the fresh claims; the clear frees the dropped ids.
    const handles = this.__handleEditor__ ?? previous.__handles__.edit();
    const links = previous.__links__.edit();
    const dropped = this.__reseal__(previous, sequence, (id) => this.__fresh__.has(id), handles, links);
    const droppedIds = new Set(dropped);
    const touched = new Set<string>();
    for (const id of dropped) {
      const key = previous.__handles__.read(id)?.key;
      if (key !== undefined) touched.add(key);
    }
    for (const [, { claim }] of this.__fresh__) touched.add(claim.key);
    if (!this.__isMonotonic__) for (const [key] of previous.__multiple__.entries()) touched.add(key);
    const keys = previous.__keys__.edit();
    const multiple = previous.__multiple__.edit();
    if (!this.__positional__)
      for (const key of touched) {
        const ids = this.__orderKey__(key, previous, droppedIds);
        keys.write(key, ids.length ? ids : undefined);
        multiple.write(key, ids.length > 1 ? true : undefined);
      }
    this.__handles__ = handles.seal();
    this.__links__ = links.seal();
    this.__keys__ = keys.seal();
    this.__multiple__ = multiple.seal();
  }

  /**
   * Order one key's kept and fresh handles by position, reading positions only where the order is unknown.
   * @param key - Rewritten key
   * @param previous - Sealed predecessor
   * @param dropped - Predecessor handles this version does not keep
   * @returns The key's handles in position order.
   */
  private __orderKey__(key: string, previous: PreorderContributors<Value>, dropped: ReadonlySet<number>): number[] {
    const kept = (previous.__keys__.get(key) ?? []).filter((id) => !dropped.has(id));
    const fresh = this.__freshByKey__.get(key) ?? [];
    const keptInOrder = this.__isMonotonic__ || kept.length < 2;
    const lastForward = this.__forwards__.reduce((end, { start, count }) => Math.max(end, start + count), 0);
    const freshAfter = !fresh.length || (this.__fresh__.get(fresh[0])?.position ?? -1) >= lastForward;
    if (!kept.length) return fresh;
    if (keptInOrder && freshAfter) return [...kept, ...fresh];
    const placed = [
      ...kept.map((id) => [this.__forwardedPosition__(id) ?? -1, id] as const),
      ...fresh.map((id) => [this.__fresh__.get(id)?.position ?? -1, id] as const),
    ];
    return placed.sort((left, right) => left[0] - right[0]).map(([, id]) => id);
  }

  /**
   * Refuse a change to this sealed version while its latest successor still edits from it.
   * @returns Nothing.
   * @throws Error while that successor has not finished: its handle store already holds this
   *   version's ids, so an id allocated or freed here could be issued twice in one sequence.
   */
  private __assertNoEditingSuccessor__(): void {
    if (this.__successor__?.__isEditing__)
      throw new Error('A sealed preorder contributor version changes only when no successor is editing from it');
  }

  /**
   * Take the least free id of a handle store and write the contribution there.
   * @param handles - Editor of a counted handle store
   * @param key - Exact grouped key
   * @param value - Value supplied by the occurrence
   * @param preferred - Whether to select the occurrence ahead of dormant alternatives
   * @returns The new contribution, already recorded in `handles`.
   */
  private __allocate__(
    handles: PageEditor<Contribution<Value>>, key: string, value: Value, preferred: boolean,
  ): Contribution<Value> {
    const claim: Contribution<Value> = { id: handles.readFirstFree(), key, value, preferred };
    handles.write(claim.id, claim);
    return claim;
  }

  /**
   * Replace the last position of this sealed version.
   * @param key - Exact grouped key of the new contribution
   * @param value - Value supplied by the occurrence
   * @param preferred - Whether to select the occurrence ahead of dormant alternatives
   * @returns Nothing. The replaced handle leaves its key; the new one is that key's last handle.
   */
  private __overwriteSealed__(key: string, value: Value, preferred: boolean): void {
    this.__assertNoEditingSuccessor__();
    const position = publicationWidth(this.__sequence__) - 1;
    const handles = this.__handles__.edit();
    const claim = this.__allocate__(handles, key, value, preferred);
    const sequence = joinPublication(slicePublication(this.__sequence__, 0, position), claim.id);
    const links = this.__links__.edit();
    const [replaced] = this.__reseal__(this, sequence, (id) => id === claim.id, handles, links);
    const replacedKey = replaced === undefined ? undefined : this.__handles__.read(replaced)?.key;
    if (!this.__positional__) {
      const keys = this.__keys__.edit();
      const multiple = this.__multiple__.edit();
      if (replacedKey !== undefined) {
        const rest = (keys.get(replacedKey) ?? []).filter((id) => id !== replaced);
        keys.write(replacedKey, rest.length ? rest : undefined);
        multiple.write(replacedKey, rest.length > 1 ? true : undefined);
      }
      const ids = [...keys.get(claim.key) ?? [], claim.id];
      keys.write(claim.key, ids);
      multiple.write(claim.key, ids.length > 1 ? true : undefined);
      this.__keys__ = keys.seal();
      this.__multiple__ = multiple.seal();
    }
    this.__sequence__ = sequence;
    this.__handles__ = handles.seal();
    this.__links__ = links.seal();
  }

  /**
   * Collect, clear and write: move a sealed source's stores to a new sequence.
   * @param source - Sealed version whose sequence, links and handles the stores start from
   * @param sequence - The new sequence
   * @param isFresh - Whether a handle of the new sequence is new in it rather than the source's
   * @param handles - Editor of the source's handle store
   * @param links - Editor of the source's link store
   * @returns The source's handles the new sequence drops; their records are cleared.
   */
  private __reseal__(
    source: PreorderContributors<Value>, sequence: PublicationNode | undefined, isFresh: (id: number) => boolean,
    handles: PageEditor<Contribution<Value>>, links: PublicationLinks,
  ): number[] {
    const shared = new Set<PublicationNode>();
    this.__collectShared__(sequence, source, isFresh, shared);
    const dropped = this.__clear__(source.__sequence__, shared, handles, links);
    this.__relink__(sequence, links, shared);
    return dropped;
  }

  /**
   * Record the source's nodes the new sequence holds in place: every source branch found with its
   * whole subtree, and every source handle leaf reached outside one.
   * @param node - Reached node of the new sequence
   * @param source - Sealed source version
   * @param isFresh - Whether a handle is new in the sequence
   * @param shared - Receives the shared nodes
   * @returns Nothing.
   */
  private __collectShared__(
    node: PublicationNode | undefined, source: PreorderContributors<Value>, isFresh: (id: number) => boolean,
    shared: Set<PublicationNode>,
  ): void {
    if (node === undefined || typeof node !== 'number' && 'gap' in node) return;
    if (typeof node === 'number') {
      if (!isFresh(node)) shared.add(node);
      return;
    }
    const prior = source.__links__.read(node.key, node.slot);
    if (prior && (prior.left === node || prior.right === node) || source.__sequence__ === node) {
      shared.add(node);
      return;
    }
    this.__collectShared__(node.left, source, isFresh, shared);
    this.__collectShared__(node.right, source, isFresh, shared);
  }

  /**
   * Clear the records of every source node outside the shared set.
   * @param root - The source's sequence
   * @param shared - Source nodes the new sequence holds in place
   * @param handles - Handle store editor
   * @param links - Link store editor
   * @returns The source's handle leaves outside the shared set: exactly the dropped handles.
   */
  private __clear__(
    root: PublicationNode | undefined, shared: ReadonlySet<PublicationNode>,
    handles: PageEditor<Contribution<Value>>, links: PublicationLinks,
  ): number[] {
    const dropped: number[] = [];
    const stack = [root];
    while (stack.length) {
      const node = stack.pop();
      if (node === undefined || shared.has(node)) continue;
      if (typeof node === 'number') {
        dropped.push(node);
        handles.write(node, undefined);
        for (const slot of [PublicationSlot.Leaf, PublicationSlot.RightStart, PublicationSlot.LeftEnd])
          links.write(node, slot, undefined);
      } else if (!('gap' in node)) {
        links.write(node.key, node.slot, undefined);
        stack.push(node.right, node.left);
      }
    }
    return dropped;
  }

  /**
   * Write the parent links of a sequence, stopping inside the subtrees it shares with its source.
   * @param node - Root of the reached subtree
   * @param links - Private writer of the new links
   * @param shared - Source nodes whose interior records are inherited unchanged
   * @param parent - Parent of this node in the new sequence
   * @returns Nothing. Leaves are keyed by handle, branches by the handle and slot of the leaf pair they
   *   separate; holes need no link.
   */
  private __relink__(
    node: PublicationNode | undefined, links: PublicationLinks, shared?: ReadonlySet<PublicationNode>,
    parent?: PublicationBranch,
  ): void {
    if (node === undefined) return;
    if (typeof node === 'number') {
      links.write(node, PublicationSlot.Leaf, parent);
      return;
    }
    if ('gap' in node) return;
    links.write(node.key, node.slot, parent);
    if (shared?.has(node)) return;
    this.__relink__(node.left, links, shared, node);
    this.__relink__(node.right, links, shared, node);
  }
}
