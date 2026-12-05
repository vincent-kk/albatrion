import { ChildGapTree } from './utils/ChildGapTree';

/** The sealed extent and coalesced holes of a child directory. */
interface ChildExtent { readonly count: number; readonly gaps?: ChildGapTree }

/** Reuse vacant child coordinates without changing the offsets of surviving ranges. */
export class ChildRangeAllocator {
  private __count__: number;
  private __gaps__: ChildGapTree | undefined;

  /**
   * Open the previous version's allocation index.
   * @param previous - Sealed coordinates whose unaffected gap subtrees remain shared
   */
  constructor(previous?: ChildExtent) {
    this.__count__ = previous?.count ?? 0;
    this.__gaps__ = previous?.gaps;
  }

  /**
   * Reserve a span for one current owner.
   * @param count - Number of child positions the owner will fill
   * @returns First address of a vacant span, extending the directory when necessary.
   */
  take(count: number): number {
    const gap = this.__gaps__?.firstFit(count);
    if (gap) {
      this.__gaps__ = this.__gaps__?.without(gap.start);
      if (gap.end - gap.start > count) this.__recordGap__(gap.start + count, gap.end);
      return gap.start;
    }
    const start = this.__count__;
    this.__count__ += count;
    return start;
  }

  /**
   * Return an unclaimed span, joining it to adjacent vacant coordinates.
   * @param start - First vacated coordinate
   * @param count - Number of vacated coordinates
   * @returns Nothing. A vacant suffix no longer occupies the directory's extent.
   */
  release(start: number, count: number): void {
    let end = start + count;
    const previous = this.__gaps__?.neighbor(start, false);
    if (previous && previous.end >= start) start = previous.start;
    let gap = this.__gaps__?.neighbor(start, true);
    while (gap && gap.start <= end) {
      end = Math.max(end, gap.end);
      this.__gaps__ = this.__gaps__?.without(gap.start);
      gap = this.__gaps__?.neighbor(start, true);
    }
    if (end === this.__count__) this.__count__ = start;
    else this.__recordGap__(start, end);
  }

  /** @returns A selected allocation index preserving unaffected coordinates. */
  seal(): ChildExtent {
    return { count: this.__count__, gaps: this.__gaps__ };
  }

  /**
   * @param start - Inclusive vacant coordinate
   * @param end - Exclusive vacant coordinate
   * @returns Nothing. The allocator owns the new index root.
   */
  private __recordGap__(start: number, end: number): void {
    this.__gaps__ = this.__gaps__?.with(start, end) ?? new ChildGapTree(start, end);
  }
}
