/** Bound the reusable index independently of the size of any input graph. */
const SLOT_LIMIT = 128;

/** Each traversal copies these own slots so inherited numeric keys cannot match. */
const emptySlots = Array.from<object | undefined>({ length: SLOT_LIMIT });

/** Only numeric locations survive a call. Weak keys retain neither input graph. */
let locations = { indices: new WeakMap<object, number>(), count: 0 };

/** Records ordered pairs for one traversal, including distinct right counterparts. */
export class VisitedPairs {
  /** Hold this generation even if a getter starts a new traversal and rotates it. */
  private readonly __locations__?: typeof locations;

  /** First right counterpart of each numbered left object for this traversal. */
  private readonly __rights__?: (object | undefined)[];

  /** First counterparts on fresh graphs and beyond the bounded index. */
  private __index__?: Map<object, object>;

  /** Additional counterparts for shared left operands. */
  private __additional__?: Map<object, Set<object>>;

  /**
   * Uses numbered slots only when a previous traversal saw the same first child.
   * @param firstLeft - Left child already tracked separately by the graph loop.
   */
  constructor(firstLeft: object) {
    if (locations.count === SLOT_LIMIT)
      locations = { indices: new WeakMap<object, number>(), count: 0 };
    if (!locations.indices.has(firstLeft)) {
      locations.indices.set(firstLeft, locations.count++);
      return;
    }
    this.__locations__ = locations;
    this.__rights__ = emptySlots.slice();
  }

  /**
   * Registers an ordered pair before classification or reading child properties.
   * @param left - First object.
   * @param right - Second object.
   * @returns Whether the same ordered pair was already seen in this traversal.
   */
  hasOrAdd(left: object, right: object): boolean {
    const table = this.__locations__;
    if (table) {
      let position = table.indices.get(left);
      if (position === undefined && table.count < SLOT_LIMIT) {
        position = table.count++;
        table.indices.set(left, position);
      }
      if (position !== undefined) {
        const rights = this.__rights__!;
        const first = rights[position];
        if (first === undefined) {
          rights[position] = right;
          return false;
        }
        return first === right || this.addCounterpart(left, right);
      }
    }
    this.__index__ ??= new Map<object, object>();
    const first = this.__index__.get(left);
    if (first === undefined) {
      this.__index__.set(left, right);
      return false;
    }
    return first === right || this.addCounterpart(left, right);
  }

  /**
   * Records a further counterpart for an already paired left operand.
   * @param left - Object with a different first counterpart.
   * @param right - Additional object to check and register.
   * @returns Whether this additional pairing was seen before.
   */
  private addCounterpart(left: object, right: object): boolean {
    this.__additional__ ??= new Map<object, Set<object>>();
    let additional = this.__additional__.get(left);
    if (additional?.has(right)) return true;
    if (additional === undefined)
      this.__additional__.set(left, (additional = new Set()));
    additional.add(right);
    return false;
  }
}
