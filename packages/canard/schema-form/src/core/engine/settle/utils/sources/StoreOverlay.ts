import type { SourceExtent } from '../../types/sourceExtent';
import { mergeSourceExtent } from './mergeSourceExtent';

/** Every unwritten layer has the same empty journal. */
const EMPTY_EDITS: ReadonlyMap<never, never> = new Map<never, never>();

/**
 * Pending semantic edits over a fixed earlier installation.
 * @typeParam Key - Stable key owned by the mounted form
 * @typeParam Value - Immutable value installed at that key
 */
export class StoreOverlay<Key, Value> implements ReadonlyMap<Key, Value> {
  /** Prior immutable version for the duration of this overlay. */
  private readonly __base__: ReadonlyMap<Key, Value>;
  /** Working values and tombstones for reached keys only. */
  private __edits__: Map<Key, Value | undefined> | undefined;
  /** Each edited key's extent when it is not the whole subtree (rule F1); an edited key absent here is whole. */
  private __extents__: Map<Key, SourceExtent> | undefined;

  /**
   * Open a local version without copying untouched records.
   * @param base - Prior version with immutable values
   */
  constructor(base: ReadonlyMap<Key, Value>) {
    this.__base__ = base;
  }

  /** Edits belonging to this layer, readable while its writer is suspended. */
  get edits(): ReadonlyMap<Key, Value | undefined> {
    return this.__edits__ ?? EMPTY_EDITS;
  }

  /**
   * The extent of each edit of this layer that names entries or none; an edited key not listed is whole.
   * @returns Extents by edited key, readable while the writer is suspended
   */
  get extents(): ReadonlyMap<Key, SourceExtent> {
    return this.__extents__ ?? EMPTY_EDITS;
  }

  /** Number of keys in this observation. */
  get size(): number {
    return this.__materialize__().size;
  }

  /**
   * Read the latest value at a key.
   * @param key - Stable store address
   * @returns Value in this observation or absence
   */
  get(key: Key): Value | undefined {
    return this.__edits__?.has(key) ? this.__edits__.get(key) : this.__base__.get(key);
  }

  /**
   * Test whether a key remains installed.
   * @param key - Stable store address
   * @returns True when the current version contains the key
   */
  has(key: Key): boolean {
    return this.__edits__?.has(key)
      ? this.__edits__.get(key) !== undefined
      : this.__base__.has(key);
  }

  /**
   * Install or remove a reached record in this working version.
   * @param key - Stable store address
   * @param value - Complete replacement or tombstone
   * @param extent - What the edit changed under the record (rule F1); merged with an earlier edit of this layer
   */
  set(key: Key, value: Value | undefined, extent: SourceExtent = 'whole'): void {
    const edits = (this.__edits__ ??= new Map());
    const prior = edits.has(key) ? (this.__extents__?.get(key) ?? 'whole') : undefined;
    edits.set(key, value);
    const merged = mergeSourceExtent(prior, extent);
    if (merged !== 'whole') (this.__extents__ ??= new Map()).set(key, merged);
    else this.__extents__?.delete(key);
  }

  /**
   * Copy the changes since an earlier operation version to another installation.
   * @param install - Writer for the destination configuration, given each edit's extent
   */
  flush(install: (key: Key, value: Value | undefined, extent: SourceExtent) => void): void {
    for (const [key, value] of this.edits) install(key, value, this.__extents__?.get(key) ?? 'whole');
  }

  /**
   * Copy this temporary version and its earlier operation layers into the mounted store.
   * @param install - Writer at the commit boundary
   */
  flushThrough(install: (key: Key, value: Value | undefined, extent: SourceExtent) => void): void {
    if (this.__base__ instanceof StoreOverlay) this.__base__.flushThrough(install);
    this.flush(install);
  }

  /**
   * Drop the extents of this version and its earlier operation layers once the commit has installed them: an extent
   * is a fact of its operation's Solves, and the checkpoint retains these overlays after the commit.
   */
  releaseExtents(): void {
    if (this.__base__ instanceof StoreOverlay) this.__base__.releaseExtents();
    this.__extents__ = undefined;
  }

  /**
   * Traverse the version's current entries only when a consumer explicitly asks.
   * @returns Ordered entries of the active version
   */
  entries(): ReturnType<Map<Key, Value>['entries']> {
    return this.__materialize__().entries();
  }

  /**
   * Traverse only the installed keys.
   * @returns Ordered keys of the active version
   */
  keys(): ReturnType<Map<Key, Value>['keys']> {
    return this.__materialize__().keys();
  }

  /**
   * Traverse only the installed values.
   * @returns Ordered values of the active version
   */
  values(): ReturnType<Map<Key, Value>['values']> {
    return this.__materialize__().values();
  }

  /**
   * Visit every installed record for an explicit scan.
   * @param callback - Consumer of each installed value and key
   * @param receiver - The consumer's optional receiver
   */
  forEach(
    callback: (value: Value, key: Key, map: ReadonlyMap<Key, Value>) => void,
    receiver?: unknown,
  ): void {
    for (const [key, value] of this) callback.call(receiver, value, key, this);
  }

  /** @returns Ordered entries of this version. */
  [Symbol.iterator](): ReturnType<Map<Key, Value>['entries']> {
    return this.entries();
  }

  /** @returns A traversal snapshot of all versions with the latest edits applied. */
  private __materialize__(): Map<Key, Value> {
    if (!(this.__base__ instanceof StoreOverlay))
      return this.__apply__(new Map(this.__base__));
    return this.__apply__(this.__base__.__materialize__());
  }

  /**
   * Apply this layer's edits to a traversal snapshot.
   * @param current - Owned snapshot of the preceding version
   * @returns The snapshot with this layer's edits
   */
  private __apply__(current: Map<Key, Value>): Map<Key, Value> {
    for (const [key, value] of this.edits) {
      if (value === undefined) current.delete(key);
      else current.set(key, value);
    }
    return current;
  }
}
