import { CheckpointRadix } from './CheckpointRadix';
import { SlotDirectory } from './SlotDirectory';

/** Slot lookup shared by the selected reading and candidate page versions. */
export class CheckpointSlots {
  private __installed__: SlotDirectory;
  private readonly __edits__ = new Map<string, number | undefined>();

  /** 슬롯 결속 · starts from the prior sealed version and shares every page. */
  constructor(installed?: SlotDirectory) {
    this.__installed__ = installed ?? new SlotDirectory(new CheckpointRadix(), 0);
  }

  /** 슬롯 결속 · reads a head with the editor's current overlay. */
  get(slot: string): number | undefined {
    return this.__edits__.has(slot) ? this.__edits__.get(slot) : this.__installed__.get(slot);
  }

  /** 슬롯 결속 · records the net change relative to the sealed version. */
  set(slot: string, ordinal: number | undefined): void {
    if (ordinal === this.__installed__.get(slot)) this.__edits__.delete(slot);
    else this.__edits__.set(slot, ordinal);
  }

  /** 슬롯 결속 · installs changed heads without cloning the directory. */
  finish(): SlotDirectory {
    if (this.__edits__.size === 0) return this.__installed__;
    let { index, nextOrder } = this.__installed__;
    for (const [slot, address] of this.__edits__) {
      const prior = index.get(slot);
      index = index.with(slot, address === undefined ? undefined : {
        address,
        order: prior?.order ?? nextOrder++,
      });
    }
    this.__edits__.clear();
    return this.__installed__ = new SlotDirectory(index, nextOrder);
  }
}
