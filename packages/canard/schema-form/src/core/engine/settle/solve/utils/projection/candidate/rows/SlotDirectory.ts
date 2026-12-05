import type { CheckpointRadix } from './CheckpointRadix';

/** Head and first insertion coordinate of one slot. */
interface SlotHead {
  readonly address: number;
  readonly order: number;
}

/** Published ReadonlyMap view over immutable slot pages. */
export class SlotDirectory extends Map<string, number> {
  /** 슬롯 결속 · pins the immutable index and next insertion coordinate. */
  constructor(readonly index: CheckpointRadix<SlotHead>, readonly nextOrder: number) {
    super();
  }

  /** 슬롯 결속 · exposes the number of occupied keys. */
  get size(): number {
    return this.index.size;
  }

  /** 슬롯 결속 · resolves the head occurrence at one exact slot. */
  get(key: string): number | undefined {
    return this.index.get(key)?.address;
  }

  /** 슬롯 결속 · observes membership through the same head lookup. */
  has(key: string): boolean {
    return this.index.get(key) !== undefined;
  }

  /** 슬롯 결속 · enumerates occupied keys in first-insertion order. */
  *entries(): MapIterator<[string, number]> {
    const entries = [...this.index.entries()].sort(([, a], [, b]) => a.order - b.order);
    for (const [key, { address }] of entries) yield [key, address];
  }

  /** 슬롯 결속 · projects keys from the ordered entries. */
  *keys(): MapIterator<string> {
    for (const [key] of this.entries()) yield key;
  }

  /** 슬롯 결속 · projects heads from the ordered entries. */
  *values(): MapIterator<number> {
    for (const [, address] of this.entries()) yield address;
  }

  /** 슬롯 결속 · enumerates the same entries through the iterable protocol. */
  [Symbol.iterator](): MapIterator<[string, number]> {
    return this.entries();
  }

  /** 슬롯 결속 · supplies the same order and receiver as the map callback. */
  forEach(callback: (value: number, key: string, map: Map<string, number>) => void,
    receiver?: unknown): void {
    for (const [key, value] of this.entries()) callback.call(receiver, value, key, this);
  }
}
