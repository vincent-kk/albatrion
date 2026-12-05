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

/** 순서 기여 · sorts safe numeric positions by their UTF-16 representation. */
function ordinalKey(ordinal: number): string {
  return String(ordinal).padStart(16, '0');
}

/** A sealed winner map and its editor for a newly visited preorder prefix. */
export class PreorderContributors<Value> extends Map<string, Value> {
  private __keys__: CheckpointRadix<Contributors<Value>>;
  private __positions__: CheckpointRadix<Contribution<Value>>;
  private __firsts__: CheckpointRadix<string>;
  private readonly __priorLength__: number;
  private __ordinal__ = -1;
  private __boundary__ = '';
  private __pending__ = false;

  /** 순서 기여 · opens an empty visible prefix over shared prior pages. */
  constructor(previous?: PreorderContributors<Value>, visible = false) {
    super();
    this.__keys__ = previous?.__keys__ ?? new CheckpointRadix();
    this.__positions__ = previous?.__positions__ ?? new CheckpointRadix();
    this.__firsts__ = previous?.__firsts__ ?? new CheckpointRadix();
    this.__priorLength__ = (previous?.__ordinal__ ?? -1) + 1;
    if (visible && previous) {
      this.__ordinal__ = previous.__ordinal__;
      this.__boundary__ = previous.__boundary__;
    }
  }

  /** 순서 기여 · advances the frontier once for the next visited occurrence. */
  enter(): void {
    if (this.__pending__) this.__record__(undefined);
    this.__ordinal__++;
    this.__pending__ = true;
  }

  /** 순서 기여 · installs one contribution, retaining dormant alternates. */
  set(key: string, value: Value, preferred = true): this {
    this.__record__({
      key,
      value,
      preferred,
      ordinal: ordinalKey(this.__ordinal__),
    });
    return this;
  }

  /** 순서 기여 · discards contributions beyond the final visited prefix. */
  finish(): this {
    if (this.__pending__) this.__record__(undefined);
    for (let next = this.__ordinal__ + 1; next < this.__priorLength__; next++)
      this.__replaceAt__(ordinalKey(next), undefined);
    return this;
  }

  /** 순서 기여 · pins a prefix before its editor resumes projection. */
  snapshot(): PreorderContributors<Value> {
    return new PreorderContributors(this, true);
  }

  /** 순서 기여 · exposes the exact number of distinct keys in the current prefix. */
  get size(): number {
    return this.__firsts__.countThrough(this.__boundary__);
  }

  /** 순서 기여 · uses the latest live occurrence or the first dormant occurrence. */
  get(key: string): Value | undefined {
    const bucket = this.__keys__.get(key);
    if (!bucket) return undefined;
    const first = bucket.all.first();
    if (!first || first.ordinal > this.__boundary__) return undefined;
    return (bucket.preferred.through(this.__boundary__) ?? first).value;
  }

  /** 순서 기여 · tests occupancy even when the map's value can be undefined. */
  has(key: string): boolean {
    const first = this.__keys__.get(key)?.all.first();
    return first !== undefined && first.ordinal <= this.__boundary__;
  }

  /** 순서 기여 · enumerates distinct keys at their first live position. */
  *keys(): MapIterator<string> {
    for (const [ordinal, key] of this.__firsts__.entries()) {
      if (ordinal > this.__boundary__) return;
      yield key;
    }
  }

  /** 순서 기여 · enumerates winners in first-insertion order. */
  *entries(): MapIterator<[string, Value]> {
    for (const key of this.keys()) {
      const bucket = this.__keys__.get(key);
      const winner = bucket?.preferred.through(this.__boundary__) ?? bucket?.all.first();
      if (!winner) throw new Error('Missing preorder contribution');
      yield [key, winner.value];
    }
  }

  /** 순서 기여 · visits current values in the same order as their keys. */
  *values(): MapIterator<Value> {
    for (const [, value] of this.entries()) yield value;
  }

  /** 순서 기여 · matches explicit entry enumeration. */
  [Symbol.iterator](): MapIterator<[string, Value]> {
    return this.entries();
  }

  /** 순서 기여 · supplies winners in map order with the bound receiver. */
  forEach(callback: (value: Value, key: string, map: Map<string, Value>) => void,
    receiver?: unknown): void {
    for (const [key, value] of this.entries()) callback.call(receiver, value, key, this);
  }

  /** 순서 기여 · opens an occurrence in the visible map after installing its fact. */
  private __record__(next: Contribution<Value> | undefined): void {
    this.__boundary__ = next?.ordinal ?? ordinalKey(this.__ordinal__);
    this.__replaceAt__(this.__boundary__, next);
    this.__pending__ = false;
  }

  /** 순서 기여 · shares all pages when an occurrence supplies the same fact. */
  private __replaceAt__(position: string, next: Contribution<Value> | undefined): void {
    const previous = this.__positions__.get(position);
    if (previous?.key === next?.key && previous?.preferred === next?.preferred &&
      Object.is(previous?.value, next?.value)) return;
    if (previous && previous.key !== next?.key)
      this.__replaceKey__(previous.key, position, undefined);
    if (next) this.__replaceKey__(next.key, position, next);
    this.__positions__ = this.__positions__.with(position, next);
  }

  /** 순서 기여 · changes the first occurrence index only when its owner changes. */
  private __replaceKey__(key: string, position: string, next: Contribution<Value> | undefined): void {
    const prior = this.__keys__.get(key);
    const oldAll = prior?.all ?? new CheckpointRadix<Contribution<Value>>();
    const oldPreferred = prior?.preferred ?? oldAll;
    const all = oldAll.with(position, next);
    const eligible = next?.preferred ? next : undefined;
    const preferred = oldPreferred === oldAll && next === eligible
      ? all : oldPreferred.with(position, eligible);
    const formerFirst = oldAll.first()?.ordinal;
    const changedFirst = all.first()?.ordinal;
    if (formerFirst !== changedFirst) {
      if (formerFirst !== undefined) this.__firsts__ = this.__firsts__.with(formerFirst, undefined);
      if (changedFirst !== undefined) this.__firsts__ = this.__firsts__.with(changedFirst, key);
    }
    this.__keys__ = this.__keys__.with(key, all.size ? { all, preferred } : undefined);
  }
}
