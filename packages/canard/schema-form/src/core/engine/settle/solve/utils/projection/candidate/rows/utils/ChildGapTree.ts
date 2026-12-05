/** An immutable address-ordered gap index with a maximum width per subtree. */
export class ChildGapTree {
  /** Number of occupied levels in this subtree. */
  readonly height: number;
  /** Largest usable gap width in this subtree. */
  readonly maximumWidth: number;

  /**
   * @param start - First vacant child coordinate
   * @param end - Exclusive end of the gap
   * @param left - Gaps with smaller starts
   * @param right - Gaps with larger starts
   */
  constructor(
    readonly start: number,
    readonly end: number,
    readonly left?: ChildGapTree,
    readonly right?: ChildGapTree,
  ) {
    this.height = 1 + Math.max(left?.height ?? 0, right?.height ?? 0);
    this.maximumWidth = Math.max(end - start, left?.maximumWidth ?? 0, right?.maximumWidth ?? 0);
  }

  /**
   * Find the first gap that can fit the requested coordinates.
   * @param width - Required contiguous child count
   * @returns The earliest fitting gap.
   */
  firstFit(width: number): ChildGapTree | undefined {
    let node: ChildGapTree | undefined = this;
    while (node && node.maximumWidth >= width) {
      if (node.left && node.left.maximumWidth >= width) node = node.left;
      else if (node.end - node.start >= width) return node;
      else node = node.right;
    }
    return undefined;
  }

  /**
   * Find the closest vacant start on the specified side of an address.
   * @param address - Child coordinate at the boundary
   * @param ascending - Whether to look toward larger coordinates
   * @returns The closest matching gap, including one starting at the boundary.
   */
  neighbor(address: number, ascending: boolean): ChildGapTree | undefined {
    let node: ChildGapTree | undefined = this;
    let nearest: ChildGapTree | undefined;
    while (node) {
      if (node.start === address) return node;
      if (ascending ? node.start > address : node.start < address) {
        nearest = node;
        node = ascending ? node.left : node.right;
      } else node = ascending ? node.right : node.left;
    }
    return nearest;
  }

  /**
   * Record one coalesced gap.
   * @param start - Address ordering key of the gap
   * @param end - Exclusive vacant bound
   * @returns A balanced index sharing all unaffected branches.
   */
  with(start: number, end: number): ChildGapTree {
    const { left, right } = this;
    if (start < this.start)
      return new ChildGapTree(this.start, this.end, left?.with(start, end) ?? new ChildGapTree(start, end), right).__balance__();
    if (start > this.start)
      return new ChildGapTree(this.start, this.end, left, right?.with(start, end) ?? new ChildGapTree(start, end)).__balance__();
    return new ChildGapTree(start, end, left, right);
  }

  /**
   * Delete an existing gap by its start.
   * @param start - Address of the gap to consume or merge
   * @returns The balanced remaining subtree, or absence when empty.
   */
  without(start: number): ChildGapTree | undefined {
    const { left, right } = this;
    if (start < this.start)
      return left ? new ChildGapTree(this.start, this.end, left.without(start), right).__balance__() : this;
    if (start > this.start)
      return right ? new ChildGapTree(this.start, this.end, left, right.without(start)).__balance__() : this;
    if (!left) return right;
    if (!right) return left;
    let successor = right;
    while (successor.left) successor = successor.left;
    return new ChildGapTree(successor.start, successor.end, left, right.without(successor.start)).__balance__();
  }

  /** @returns The same address sequence with at most one level of imbalance per node. */
  private __balance__(): ChildGapTree {
    const { left, right } = this;
    if (left && left.height > (right?.height ?? 0) + 1) {
      const middle = left.right;
      return this.__rotateRight__(middle && middle.height > (left.left?.height ?? 0)
        ? left.__rotateLeft__(middle) : left);
    }
    if (right && right.height > (left?.height ?? 0) + 1) {
      const middle = right.left;
      return this.__rotateLeft__(middle && middle.height > (right.right?.height ?? 0)
        ? right.__rotateRight__(middle) : right);
    }
    return this;
  }

  /**
   * @param pivot - Right child, with any inner imbalance already resolved
   * @returns The rebased subtree with the same address order.
   */
  private __rotateLeft__(pivot: ChildGapTree): ChildGapTree {
    return new ChildGapTree(pivot.start, pivot.end,
      new ChildGapTree(this.start, this.end, this.left, pivot.left), pivot.right);
  }

  /**
   * @param pivot - Left child, with any inner imbalance already resolved
   * @returns The rebased subtree with the same address order.
   */
  private __rotateRight__(pivot: ChildGapTree): ChildGapTree {
    return new ChildGapTree(pivot.start, pivot.end,
      pivot.left, new ChildGapTree(this.start, this.end, pivot.right, this.right));
  }
}
