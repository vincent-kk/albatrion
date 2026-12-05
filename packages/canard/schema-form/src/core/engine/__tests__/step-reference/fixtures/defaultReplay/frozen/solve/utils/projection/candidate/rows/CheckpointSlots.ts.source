/** Slot lookup shared by the selected reading and candidate page versions. */
export class CheckpointSlots {
  /** Topology edits, including explicit withdrawals. */
  private readonly __edits__ = new Map<string, number>();
  /** Cold projection fills its only slot index during the existing visits. */
  private __initial__: Map<string, number> | undefined;
  private __installed__: ReadonlyMap<string, number>;

  /**
   * Share existing keys until topology changes.
   * @param __installed__ - Prior immutable typed slot index
   */
  constructor(installed?: ReadonlyMap<string, number>) {
    this.__initial__ = installed ? undefined : new Map();
    this.__installed__ = installed ?? this.__initial__ ?? new Map();
  }

  /** Read a head occurrence by its stable slot. */
  get(slot: string): number | undefined {
    const edited = this.__edits__.size ? this.__edits__.get(slot) : undefined;
    return edited === undefined ? this.__installed__.get(slot) : edited < 0 ? undefined : edited;
  }

  /** Change a typed slot's head occurrence or withdraw its binding. */
  set(slot: string, ordinal: number | undefined): void {
    if (this.__initial__) {
      if (ordinal === undefined) this.__initial__.delete(slot);
      else this.__initial__.set(slot, ordinal);
      return;
    }
    if (ordinal === this.__installed__.get(slot)) {
      if (this.__edits__.size) this.__edits__.delete(slot);
    } else this.__edits__.set(slot, ordinal ?? -1);
  }

  /** Install topology edits, sharing the unchanged index by identity. */
  finish(): ReadonlyMap<string, number> {
    this.__initial__ = undefined;
    if (this.__edits__.size === 0) return this.__installed__;
    const installed = new Map(this.__installed__);
    for (const [slot, ordinal] of this.__edits__)
      if (ordinal < 0) installed.delete(slot);
      else installed.set(slot, ordinal);
    this.__installed__ = installed;
    this.__edits__.clear();
    return installed;
  }
}
