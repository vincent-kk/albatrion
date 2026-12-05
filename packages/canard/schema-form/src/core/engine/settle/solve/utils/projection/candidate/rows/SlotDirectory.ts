import type { CheckpointRadix } from './CheckpointRadix';

/** Head and first insertion coordinate of one slot. */
interface SlotHead {
  readonly address: number;
  readonly order: number;
}

/** Published ReadonlyMap view over immutable slot pages. */
export class SlotDirectory extends Map<string, number> {
  /**
   * Pin the slot heads and insertion coordinates.
   * @param index - Sealed radix of distinct typed slots
   * @param nextOrder - Next insertion position after the occupied slots
   * @returns A read-only snapshot over one radix version.
   */
  constructor(readonly index: CheckpointRadix<SlotHead>, readonly nextOrder: number) {
    super();
  }

  /**
   * Count selected heads in the sealed slot map.
   * @returns The number of distinct occupied slots.
   */
  get size(): number {
    return this.index.size;
  }

  /**
   * Read the head row of one typed slot.
   * @param key - Exact typed slot key
   * @returns The selected occurrence address or absence.
   */
  get(key: string): number | undefined {
    return this.index.get(key)?.address;
  }

  /**
   * Test occupancy of an exact typed slot.
   * @param key - Exact typed slot key
   * @returns Whether the sealed map holds a head for the key.
   */
  has(key: string): boolean {
    return this.index.get(key) !== undefined;
  }

  /**
   * Present heads in first-insertion order.
   * @returns An iterator over the ordered key and address pairs.
   */
  *entries(): MapIterator<[string, number]> {
    const entries = [...this.index.entries()].sort(([, a], [, b]) => a.order - b.order);
    for (const [key, { address }] of entries) yield [key, address];
  }

  /**
   * Expose slot keys in first-insertion order.
   * @returns An iterator over the same keys as entries.
   */
  *keys(): MapIterator<string> {
    for (const [key] of this.entries()) yield key;
  }

  /**
   * Expose slot heads in first-insertion order.
   * @returns An iterator over the same heads as entries.
   */
  *values(): MapIterator<number> {
    for (const [, address] of this.entries()) yield address;
  }

  /**
   * Expose the ordered map iteration surface.
   * @returns The same iterator as entries.
   */
  [Symbol.iterator](): MapIterator<[string, number]> {
    return this.entries();
  }

  /**
   * Visit the slot heads with map callback semantics.
   * @param callback - Visitor receiving the address, key, and this directory
   * @param receiver - Optional this value supplied to the visitor
   * @returns Nothing. Callbacks run in first-insertion order.
   */
  forEach(callback: (value: number, key: string, map: Map<string, number>) => void,
    receiver?: unknown): void {
    for (const [key, value] of this.entries()) callback.call(receiver, value, key, this);
  }
}
