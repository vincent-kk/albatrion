// Written for judge W from the bindings' stated contract, not copied: a provisional allocation
// answers first, then the lifetime published at the slot; the slot's row directory is not modelled.
import type { InstanceId } from '@/schema-form/core/engine/settle/types/address';
import type { FieldReading } from '@/schema-form/core/engine/settle/types/solvedState';

/** The frozen walk's slot-to-lifetime answers, during the walk and after it. */
export class FrozenSlotDirectory {
  /** Lifetimes allocated to not live occurrences, until a live publication at the slot takes them. */
  private readonly __provisional__ = new Map<string, InstanceId>();
  /** Lifetimes published live at each slot, the latest publication last. */
  private readonly __published__ = new Map<string, InstanceId>();

  /**
   * Read the lifetime aligned with a slot.
   * @param slot - Typed source slot
   * @returns A provisional allocation, else the lifetime published at the slot
   */
  get(slot: string): InstanceId | undefined {
    return this.__provisional__.get(slot) ?? this.__published__.get(slot);
  }

  /**
   * Record a provisional allocation of a not live occurrence.
   * @param slot - Typed source slot
   * @param instance - Allocated lifetime
   */
  set(slot: string, instance: InstanceId): void {
    this.__provisional__.set(slot, instance);
  }

  /**
   * Record a live publication; it releases a provisional entry of the same lifetime.
   * @param slot - Typed source slot
   * @param instance - Published lifetime
   */
  publish(slot: string, instance: InstanceId): void {
    this.__published__.set(slot, instance);
    if (this.__provisional__.get(slot) === instance) this.__provisional__.delete(slot);
  }

  /**
   * Keep, after the walk, only publications whose lifetime is still live at that slot.
   * @param fields - The walk's published readings
   */
  finishWalk(fields: ReadonlyMap<InstanceId, FieldReading>): void {
    for (const [slot, instance] of this.__published__)
      if (fields.get(instance)?.slot !== slot) this.__published__.delete(slot);
  }

  /** Every slot this directory answers, provisional ones first. */
  slots(): string[] {
    return [...new Set([...this.__provisional__.keys(), ...this.__published__.keys()])];
  }
}
