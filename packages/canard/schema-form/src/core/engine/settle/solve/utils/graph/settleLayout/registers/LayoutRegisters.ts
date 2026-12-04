import type { RegisterTable } from '../../../../types/registerTable';

/** The canonical supply prefix is carried by the projected root that observes it. */
const supplyPrefix = Symbol('supply prefix');
/** An internal projection root can pin one canonical position at allocation. */
type SupplyRoot = object & { [supplyPrefix]?: number };

/** One immutable result cell shared by completed layouts. */
export interface RegisterCell<Value> {
  /** Last canonical value of the cell. */
  readonly value: Value;
  /** Installation position when scalar supply is read from the register. */
  readonly supplyRevision?: number;
}

/** A layout exposes only the registers already reached in its canonical schedule. */
export class LayoutRegisters<Value> implements RegisterTable<Value> {
  /** The order of the cells visible at this layout boundary. */
  private readonly __cells__ = new Map<string, RegisterCell<Value> | undefined>();
  /** Earlier cells of the keys touched in the current sweep. */
  private __sweep__: Map<string, RegisterCell<Value> | undefined> | undefined;
  /** An open sweep allocates its journal when the first register changes. */
  private __isSweeping__ = false;
  /** Occupied slots withdrawn during the current sweep. */
  private readonly __removed__ = new Set<string>();

  /** Most recent deferred supply position of this layout. */
  private __supplyRevision__ = 0;

  /** Attach the current supply prefix when a new projection root becomes observable. */
  pinSupply: ((root: SupplyRoot) => void) | undefined;

  /** Enable root pinning when the layout first defers a scalar repair. */
  private __openSupplyPin__(revision: number): void {
    this.__supplyRevision__ = revision;
    this.pinSupply ??= (root) => {
      root[supplyPrefix] = this.__supplyRevision__;
    };
  }

  /** Number of currently visible registers. */
  get size(): number {
    return this.__cells__.size - this.__removed__.size;
  }

  /** Read a register already installed in this layout. */
  get(key: string): Value | undefined {
    return this.__cells__.get(key)?.value;
  }

  /**
   * Read a deferred supplier at a root's pinned canonical prefix.
   * @param key - Stable slot of the selected declaration
   * @param root - Projection root of the requesting prefix
   * @returns The supplier already installed at that prefix
   */
  readDeferredSupply(key: string, root: SupplyRoot): Value | undefined {
    const revision = root[supplyPrefix];
    if (revision === undefined) return undefined;
    const cell = this.__cells__.get(key);
    return cell?.supplyRevision !== undefined && cell.supplyRevision <= revision
      ? cell.value : undefined;
  }

  /** Test whether the current layout contains a register. */
  has(key: string): boolean {
    return this.__cells__.get(key) !== undefined;
  }

  /** Read the cell for a completed register. */
  readCell(key: string): RegisterCell<Value> | undefined {
    return this.__cells__.get(key);
  }

  /** Install a cell for a change made during canonical evaluation. */
  set(key: string, value: Value): void {
    this.__remember__(key);
    this.__removed__.delete(key);
    this.__cells__.set(key, { value });
  }

  /**
   * Install the first writer of an acyclic slot without changing its raw reading.
   * @param key - Empty register slot in a layout with no open sweep
   * @param value - Held scalar supplier matching the projected raw reading
   * @param supplyRevision - Current nonzero canonical installation position
   */
  setWithSupply(key: string, value: Value, supplyRevision: number): void {
    this.__openSupplyPin__(supplyRevision);
    this.__cells__.set(key, { value, supplyRevision });
  }

  /**
   * Connect an earlier immutable register without writing its value again.
   * @param key - Slot of the successful earlier declaration
   * @param cell - Previously completed immutable reading
   * @param defersSupply - The cell remains eligible at its original install position
   */
  reuse(key: string, cell: RegisterCell<Value>, defersSupply = false): void {
    const revision = cell.supplyRevision;
    if (defersSupply && revision !== undefined) this.__openSupplyPin__(revision);
    this.__cells__.set(key, !defersSupply && revision !== undefined
      ? { value: cell.value }
      : cell);
  }

  /** Remove a register when evaluation or rollback withdraws it. */
  delete(key: string): boolean {
    if (this.__isSweeping__) {
      if (!this.has(key)) return false;
      this.__remember__(key);
      this.__removed__.add(key);
      this.__cells__.set(key, undefined);
      return true;
    }
    return this.__cells__.delete(key);
  }

  /** Discard all cells visible in the current layout. */
  clear(): void {
    this.__cells__.clear();
    this.__removed__.clear();
  }

  /** Open a journal for precisely the registers that this sweep may change. */
  beginSweep(): void {
    this.__isSweeping__ = true;
  }

  /**
   * Publish the writes of a complete sweep or restore its previous cells.
   * @param rollback - Whether evaluation exhausted its budget partway through
   * @returns The actual number of cell changes undone by rollback
   */
  finishSweep(rollback: boolean): number {
    let restored = 0;
    if (rollback)
      for (const [key, before] of this.__sweep__ ?? []) {
        if (!Object.is(this.get(key), before?.value) || this.has(key) !== (before !== undefined))
          restored++;
        if (before) this.__cells__.set(key, before);
        else this.__cells__.delete(key);
      }
    else
      for (const key of this.__removed__) this.__cells__.delete(key);
    this.__removed__.clear();
    this.__sweep__ = undefined;
    this.__isSweeping__ = false;
    return restored;
  }

  /** Iterate the visible register keys in canonical installation order. */
  keys(): ReturnType<Map<string, Value>['keys']> {
    return this.__removed__.size === 0 ? this.__cells__.keys() : this.__snapshot__().keys();
  }

  /** Create an ordered register observation on demand. */
  entries(): ReturnType<Map<string, Value>['entries']> {
    return this.__snapshot__().entries();
  }

  /** Read the visible values in canonical installation order. */
  values(): ReturnType<Map<string, Value>['values']> {
    return this.__snapshot__().values();
  }

  /** Visit the current values with the register table as the collection argument. */
  forEach(
    callback: (value: Value, key: string, table: ReadonlyMap<string, Value>) => void,
    receiver?: unknown,
  ): void {
    for (const [key, cell] of this.__cells__)
      if (cell) callback.call(receiver, cell.value, key, this);
  }

  /** Iterate an ordered observation of this layout. */
  [Symbol.iterator](): ReturnType<Map<string, Value>['entries']> {
    return this.entries();
  }

  /** Materialize values for an explicit full-table observation. */
  private __snapshot__(): Map<string, Value> {
    const snapshot = new Map<string, Value>();
    for (const [key, cell] of this.__cells__)
      if (cell) snapshot.set(key, cell.value);
    return snapshot;
  }

  /** Remember only the first write to a key in this sweep. */
  private __remember__(key: string): void {
    if (this.__isSweeping__ && !this.__sweep__?.has(key))
      (this.__sweep__ ??= new Map()).set(key, this.__cells__.get(key));
  }
}
