import type { Page, PageCursor } from './pageTree';
import { PAGE_WIDTH, attachCursor, readAtCursor } from './pageTree';
import type { PageVersion } from './PageVersion';

/** A private page writer. Sealing changes its ownership token for later writes. */
export class PageEditor<Value> {
  private __owner__ = {};
  /** Current leaf in the editor; writes use it only while its owner still matches. */
  declare private readonly __cursor__: PageCursor<Value>;

  /** Token for cells that can still be filled in place by their owning editor. */
  get cellOwner(): object {
    return this.__owner__;
  }

  /**
   * Start from an earlier sealed directory.
   * @param __root__ - Earlier top page
   * @param __stride__ - Earlier span of each root element
   * @param __constructVersion__ - Constructor supplied by the version that opens this editor
   */
  constructor(
    private __root__: Page<Value> | undefined,
    private __stride__: number,
    private readonly __constructVersion__: typeof PageVersion<Value>,
  ) {
    attachCursor<Value>(this);
  }

  /**
   * Read a value including this editor's changes.
   * @param address - Stable ordinal within this store
   * @returns Currently visible value
   */
  read(address: number): Value | undefined {
    return readAtCursor(this.__cursor__, this.__root__, this.__stride__, address);
  }

  /**
   * Write one address, copying at most one page per digit.
   * @param address - Nonnegative safe integer assigned to the occurrence or range element
   * @param value - Complete cell or a tombstone for its withdrawal
   */
  write(address: number, value: Value | undefined): void {
    if (!Number.isSafeInteger(address) || address < 0)
      throw new RangeError('Checkpoint page addresses must be nonnegative safe integers');
    const { block, leaf } = this.__cursor__;
    const digit = address - block;
    if (digit >= 0 && digit < PAGE_WIDTH && leaf?.owner === this.__owner__) {
      leaf.values[digit] = value;
      return;
    }
    while (address >= this.__stride__ * PAGE_WIDTH) {
      const children = new Array<Page<Value> | undefined>(PAGE_WIDTH);
      children[0] = this.__root__;
      this.__root__ = { owner: this.__owner__, children };
      this.__stride__ *= PAGE_WIDTH;
    }
    this.__root__ = this.__write__(this.__root__, this.__stride__, address, value);
  }

  /** Seal the current root. Later writes can only mutate pages under a new token. */
  seal(): PageVersion<Value> {
    const version = new this.__constructVersion__(this.__root__, this.__stride__);
    this.__owner__ = {};
    return version;
  }

  /**
   * Write one private path, cloning a page only when its owner differs.
   * @param page - Existing page at the current depth, if occupied
   * @param stride - Span of one child page at that depth
   * @param address - Complete ordinal, from which this depth reads one digit
   * @param value - Cell written at the final digit
   * @returns Owned replacement page
   */
  private __write__(
    page: Page<Value> | undefined,
    stride: number,
    address: number,
    value: Value | undefined,
  ): Page<Value> {
    const digit = Math.floor(address / stride) % PAGE_WIDTH;
    if (stride === 1) {
      const previous = page && 'values' in page ? page.values : undefined;
      const values = page?.owner === this.__owner__ && previous
        ? previous
        : previous?.slice() ?? new Array<Value | undefined>(PAGE_WIDTH);
      values[digit] = value;
      this.__cursor__.block = address - digit;
      return this.__cursor__.leaf = values === previous && page && 'values' in page
        ? page : { owner: this.__owner__, values };
    }
    const previous = page && 'children' in page ? page.children : undefined;
    const children = page?.owner === this.__owner__ && previous
      ? previous
      : previous?.slice() ?? new Array<Page<Value> | undefined>(PAGE_WIDTH);
    children[digit] = this.__write__(children[digit], stride / PAGE_WIDTH, address, value);
    return children === previous && page ? page : { owner: this.__owner__, children };
  }
}
