import { CheckpointRadix } from './CheckpointRadix';
import { SlotDirectory } from './SlotDirectory';

/** Slot lookup shared by the selected reading and candidate page versions. */
export class CheckpointSlots {
  private __installed__: SlotDirectory;
  private readonly __edits__ = new Map<string, number | undefined>();

  /**
   * Open an editor over one immutable slot snapshot.
   * @param installed - Previous snapshot or absence for a new checkpoint
   * @returns An edit overlay sharing the sealed radix pages.
   */
  constructor(installed?: SlotDirectory) {
    this.__installed__ = installed ?? new SlotDirectory(new CheckpointRadix(), 0);
  }

  /**
   * Read a head through the working overlay.
   * @param slot - Exact typed slot selected by the candidate
   * @returns The current selected address or absence after withdrawal.
   */
  get(slot: string): number | undefined {
    return this.__edits__.has(slot) ? this.__edits__.get(slot) : this.__installed__.get(slot);
  }

  /**
   * Record the net head change against the sealed version.
   * @param slot - Exact typed slot being edited
   * @param ordinal - New head address or undefined to withdraw it
   * @returns Nothing. A change back to the installed address clears its edit.
   */
  set(slot: string, ordinal: number | undefined): void {
    if (ordinal === this.__installed__.get(slot)) this.__edits__.delete(slot);
    else this.__edits__.set(slot, ordinal);
  }

  /**
   * Publish changed slot heads with their original insertion coordinates.
   * @returns The sealed directory for the current version.
   */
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
