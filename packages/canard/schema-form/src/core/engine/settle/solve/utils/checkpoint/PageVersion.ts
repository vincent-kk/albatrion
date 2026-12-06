import type { Page, PageCursor } from './pageTree';
import { attachCursor, readAtCursor } from './pageTree';
import { PageEditor } from './PageEditor';

/** A sealed directory over occupied aligned address ranges. */
export class PageVersion<Value> {
  declare private readonly __cursor__: PageCursor<Value>;

  /**
   * Own the current occupied root.
   * @param __root__ - Published page root or absence for an empty store
   * @param __counted__ - Whether the store keeps occupancy counts, so an editor can find its first free address
   */
  constructor(private readonly __root__?: Page<Value>, private readonly __counted__ = false) {
    attachCursor<Value>(this);
  }

  /**
   * Read an installed value without allocating a path.
   * @param address - Stable ordinal within this store
   * @returns The version's value at that address.
   */
  read(address: number): Value | undefined {
    return readAtCursor(this.__cursor__, this.__root__, address);
  }

  /** @returns A writer sharing sealed pages until it edits their contents. */
  edit(): PageEditor<Value> {
    return new PageEditor(this.__root__, PageVersion<Value>, this.__counted__);
  }
}
