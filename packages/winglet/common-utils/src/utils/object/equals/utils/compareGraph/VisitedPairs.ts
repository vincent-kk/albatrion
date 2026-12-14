/** Remembers every counterpart seen for each left operand during a traversal. */
export class VisitedPairs {
  /** The first counterpart usually suffices for the entire graph. */
  private readonly __index__ = new Map<object, object>();

  /** Extra counterparts for shared nodes paired with distinct objects. */
  private __additional__?: Map<object, Set<object>>;

  /**
   * Registers the ordered pair and reports whether it was previously registered.
   * @param left - First object.
   * @param right - Second object.
   * @returns Whether both objects already appeared together in this order.
   */
  hasOrAdd(left: object, right: object): boolean {
    const index = this.__index__;
    const first = index.get(left);
    if (first === undefined) {
      index.set(left, right);
      return false;
    }
    if (first === right) return true;
    this.__additional__ ??= new Map<object, Set<object>>();
    const others = this.__additional__;
    let additional = others.get(left);
    if (additional?.has(right)) return true;
    if (additional === undefined) others.set(left, (additional = new Set()));
    additional.add(right);
    return false;
  }
}
