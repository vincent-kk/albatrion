import type { Page, PageCursor } from './pageTree';
import { PAGE_WIDTH, attachCursor, readAtCursor, readFirstFree } from './pageTree';
import type { PageVersion } from './PageVersion';
import { writePage } from './utils/pageTree/writePage';

/** An editor retains only occupied paths and copies pages shared by prior versions. */
export class PageEditor<Value> {
  private __owner__ = {};
  declare private readonly __cursor__: PageCursor<Value>;

  /** Token for cells that can still be filled in place by their owning editor. */
  get cellOwner(): object {
    return this.__owner__;
  }

  /**
   * Start from an earlier sealed directory.
   * @param __root__ - Earlier occupied root
   * @param __constructVersion__ - Constructor supplied by the version opening this editor
   * @param __counted__ - Whether the store keeps occupancy counts; its sealed versions keep them too
   */
  constructor(
    private __root__: Page<Value> | undefined,
    private readonly __constructVersion__: typeof PageVersion<Value>,
    private readonly __counted__ = false,
  ) {
    attachCursor<Value>(this);
  }

  /**
   * Read a value including this editor's changes.
   * @param address - Stable ordinal within this store
   * @returns Currently visible value.
   */
  read(address: number): Value | undefined {
    return readAtCursor(this.__cursor__, this.__root__, address);
  }

  /**
   * Write or remove one occupied address.
   * @param address - Nonnegative safe cell ordinal
   * @param value - Complete cell or undefined to withdraw it
   * @returns Nothing. Missing removals preserve the existing directory.
   */
  write(address: number, value: Value | undefined): void {
    if (!Number.isSafeInteger(address) || address < 0)
      throw new RangeError('Checkpoint page addresses must be nonnegative safe integers');
    if (value === undefined && this.read(address) === undefined) return;
    const { block, leaf } = this.__cursor__;
    const digit = address - block;
    // A counted store never writes in place: every changed page is a copy carrying its new count.
    if (!this.__counted__ && value !== undefined && digit >= 0 && digit < PAGE_WIDTH && leaf?.owner === this.__owner__) {
      leaf.values[digit] = value;
      leaf.mask |= 1 << digit;
      return;
    }
    this.__root__ = writePage(this.__root__, this.__owner__, address, value, this.__cursor__, this.__counted__);
    if (value === undefined) {
      this.__cursor__.block = -PAGE_WIDTH;
      this.__cursor__.leaf = undefined;
    }
  }

  /** @returns The occupied root, pinned before this editor changes ownership. */
  seal(): PageVersion<Value> {
    const version = new this.__constructVersion__(this.__root__, this.__counted__);
    this.__owner__ = {};
    return version;
  }

  /**
   * Find the least address with no value.
   * @returns The least unoccupied nonnegative address, in one descent.
   * @throws Error when the store keeps no occupancy counts.
   */
  readFirstFree(): number {
    if (!this.__counted__) throw new Error('Only a counted page store finds its first free address');
    return readFirstFree(this.__root__);
  }
}
