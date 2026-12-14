/** Records ordered pairs for one traversal, indexing only after the small linear buffer fills. */
export class VisitedPairs {
  /** Flat pairs avoid a per-object collection for small inputs. */
  private readonly __pairs__: object[] = [];

  /** Index for larger graphs. */
  private __index__: Map<object, object> | undefined;

  /** Additional counterparts for a left operand with more than one match. */
  private readonly __additional__ = new Map<object, Set<object>>();

  /**
   * Registers the ordered pair and reports whether it was previously registered.
   * @param left - First object.
   * @param right - Second object.
   * @returns Whether both objects already appeared together in this order.
   */
  hasOrAdd(left: object, right: object): boolean {
    if (this.__index__) return this.indexPair(this.__index__, left, right);

    const pairs = this.__pairs__;
    for (let index = 0; index < pairs.length; index += 2)
      if (pairs[index] === left && pairs[index + 1] === right) return true;

    pairs.push(left, right);
    if (pairs.length === 32) {
      const index = new Map<object, object>();
      for (let offset = 0; offset < pairs.length; offset += 2)
        this.indexPair(index, pairs[offset], pairs[offset + 1]);
      this.__index__ = index;
      pairs.length = 0;
    }

    return false;
  }

  /** Adds one counterpart without allocating a set until a left operand has multiple counterparts. */
  private indexPair(index: Map<object, object>, left: object, right: object): boolean {
    const first = index.get(left);
    if (first === undefined) {
      index.set(left, right);
      return false;
    }
    if (first === right) return true;
    let additional = this.__additional__.get(left);
    if (additional?.has(right)) return true;
    if (additional === undefined) this.__additional__.set(left, (additional = new Set()));
    additional.add(right);
    return false;
  }
}
