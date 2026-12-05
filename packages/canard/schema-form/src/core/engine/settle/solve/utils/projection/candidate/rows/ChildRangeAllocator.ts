/** Vacant interval between two occupied child ranges. */
interface ChildGap { readonly start: number; readonly end: number }

/** The sealed extent and coalesced holes of a child directory. */
interface ChildExtent { readonly count: number; readonly gaps: readonly ChildGap[] }

/** Reuse vacant child coordinates without changing the offsets of surviving ranges. */
export class ChildRangeAllocator {
  private __count__: number;
  private __edited__: ChildGap[] | undefined;
  private __gaps__: readonly ChildGap[];

  /**
   * Open the previous version's allocation index.
   * @param previous - Sealed coordinates; unchanged operations share their gap list
   */
  constructor(previous?: ChildExtent) {
    this.__count__ = previous?.count ?? 0;
    this.__gaps__ = previous?.gaps ?? [];
  }

  /**
   * Reserve a span for one current owner.
   * @param count - Number of child positions the owner will fill
   * @returns First address of a vacant span, extending the directory when necessary.
   */
  take(count: number): number {
    const gaps = this.__edited__ ?? this.__gaps__;
    const offset = gaps.findIndex(({ start, end }) => end - start >= count);
    const gap = gaps[offset];
    if (gap) {
      const edited = this.__editGaps__();
      if (gap.end - gap.start === count) edited.splice(offset, 1);
      else edited[offset] = { start: gap.start + count, end: gap.end };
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
    const gaps = this.__editGaps__();
    let end = start + count;
    let offset = gaps.findIndex((gap) => gap.end >= start);
    if (offset < 0) offset = gaps.length;
    let until = offset;
    for (; until < gaps.length; until++) {
      const gap = gaps[until];
      if (gap.start > end) break;
      start = Math.min(start, gap.start);
      end = Math.max(end, gap.end);
    }
    if (end === this.__count__) {
      this.__count__ = start;
      gaps.splice(offset, until - offset);
    } else gaps.splice(offset, until - offset, { start, end });
  }

  /** @returns A selected allocation index preserving unaffected coordinates. */
  seal(): ChildExtent {
    this.__gaps__ = this.__edited__ ?? this.__gaps__;
    this.__edited__ = undefined;
    return { count: this.__count__, gaps: this.__gaps__ };
  }

  /** @returns The writable list owned by the editor's current allocation. */
  private __editGaps__(): ChildGap[] {
    return this.__edited__ ??= this.__gaps__.slice();
  }
}
