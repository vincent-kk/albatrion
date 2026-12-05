import type { InstanceId } from '../../types/address';
import type { FieldSource } from '../../types/sourceState';

/** The checkpoint's existing slot index, sharing installed sources when they own its lifetime. */
export class SlotBindings {
  /** A provisional slot carries just its allocated identity. */
  private readonly __bindings__ = new Map<string, InstanceId | FieldSource>();

  /**
   * Read the lifetime aligned at a slot, including provisional fields.
   * @param slot - Canonical source coordinate in the checkpoint
   * @returns Allocated lifetime, absent before projection visits the slot
   */
  get(slot: string): InstanceId | undefined {
    const binding = this.__bindings__.get(slot);
    return typeof binding === 'number' ? binding : binding?.instance;
  }

  /**
   * Read the installed source of an aligned lifetime.
   * @param slot - Canonical source coordinate in the checkpoint
   * @returns Shared installed source, when the projection owns one
   */
  readSource(slot: string): FieldSource | undefined {
    const binding = this.__bindings__.get(slot);
    return typeof binding === 'number' ? undefined : binding;
  }

  /**
   * Register a projected address in its checkpoint.
   * @param slot - Canonical source coordinate
   * @param instance - Lifetime chosen for that address
   * @param source - Installed source when the projected binding can share it
   */
  set(slot: string, instance: InstanceId, source?: FieldSource): void {
    this.__bindings__.set(slot, source?.instance === instance ? source : instance);
  }

  /**
   * Update the source pointer while leaving the projected lifetime intact.
   * @param slot - Address the completed checkpoint is installing
   * @param source - Installed source, or absence when the slot was removed
   * @returns Whether the operation needs to carry the edit into the next Solve
   */
  installSource(slot: string, source: FieldSource | undefined): boolean {
    const binding = this.__bindings__.get(slot);
    if (binding === source) return false;
    const instance = typeof binding === 'number' ? binding : binding?.instance;
    if (instance !== undefined) this.set(slot, instance, source);
    return true;
  }

  /**
   * Remove the retired lifetime's entry while preserving a replacement at the slot.
   * @param slot - Last canonical coordinate of the retiring lifetime
   * @param instance - Retired identity belonging to that coordinate
   */
  retire(slot: string, instance: InstanceId): void {
    const binding = this.__bindings__.get(slot);
    if ((typeof binding === 'number' ? binding : binding?.instance) === instance)
      this.__bindings__.delete(slot);
  }
}
