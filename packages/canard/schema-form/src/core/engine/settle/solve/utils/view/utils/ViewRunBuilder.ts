import type { ViewRunSegment } from '../ViewRunSegment';

/** Compress consecutive sibling witnesses without reading a borrowed child. */
export class ViewRunBuilder {
  private readonly __segments__: ViewRunSegment[] = [];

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
    else this.__segments__.push(next);
  }

  /** @returns Ordered segment coordinates for the now completed branch. */
  finish(): readonly ViewRunSegment[] {
    return this.__segments__;
  }
}
