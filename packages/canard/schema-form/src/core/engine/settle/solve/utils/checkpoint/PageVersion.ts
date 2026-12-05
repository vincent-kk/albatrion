import type { Page, PageCursor } from './pageTree';
import { attachCursor, readAtCursor } from './pageTree';
import { PageEditor } from './PageEditor';

/** A sealed directory over fixed-width address ranges. */
export class PageVersion<Value> {
  /** Cursor into the immutable directory for repeated reads of nearby cells. */
  declare private readonly __cursor__: PageCursor<Value>;

  /**
   * Hold one sealed root and its addressing stride.
   * @param __root__ - Published page root or an unoccupied store
   * @param __stride__ - Span of each root element
   */
  constructor(
    private readonly __root__?: Page<Value>,
    private readonly __stride__ = 1,
  ) {
    attachCursor<Value>(this);
  }

  /**
   * Read an installed value without allocating a path.
   * @param address - Stable ordinal within this store
   * @returns The version's value at that address
   */
  read(address: number): Value | undefined {
    return readAtCursor(this.__cursor__, this.__root__, this.__stride__, address);
  }

  /** Open a writer that shares every page until the writer reaches it. */
  edit(): PageEditor<Value> {
    return new PageEditor(this.__root__, this.__stride__, PageVersion<Value>);
  }
}
