import type { ViewRunSegment } from '../ViewRunSegment';

/** Compress consecutive sibling witnesses without reading a borrowed child. */
export class ViewRunBuilder {
  private readonly __segments__: ViewRunSegment[] = [];

  /**
   * Anchor the witnesses to their branch so they remain valid after a splice.
   * @param __preorder__ - First preorder position of the owner's occurrence
   * @param __live__ - First live position of the owner's occurrence
   */
  constructor(private readonly __preorder__: number, private readonly __live__: number) {}

  /**
   * Add the next current sibling interval to its owning branch.
   * @param next - Completed visited or certified coordinates in sibling order
   * @returns Nothing. Equivalent contiguous witnesses share a single segment.
   */
  add(next: ViewRunSegment): void {
    const last = this.__segments__.at(-1);
    if (last && last.until === next.first && last.eligible === next.eligible &&
      last.preorderWidth === next.preorderWidth && last.liveWidth === next.liveWidth)
      this.__segments__[this.__segments__.length - 1] = { ...last, until: next.until };
    else this.__segments__.push({ ...next, preorder: next.preorder - this.__preorder__, live: next.live - this.__live__ });
  }

  /** @returns Ordered segment coordinates for the now completed branch. */
  finish(): readonly ViewRunSegment[] {
    return this.__segments__;
  }
}
