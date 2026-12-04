import type { RegisterTable } from '../../../../types/registerTable';

/** One immutable result cell shared by completed layouts. */
export interface RegisterCell<Value> {
  /** Last canonical value of the cell. */
  readonly value: Value;
}

/** A layout exposes only the registers already reached in its canonical schedule. */
export class LayoutRegisters<Value> implements RegisterTable<Value> {
  /** The order of the cells visible at this layout boundary. */
  private readonly __cells__ = new Map<string, RegisterCell<Value> | undefined>();
  /** Earlier cells of the keys touched in the current sweep. */
  private __sweep__: Map<string, RegisterCell<Value> | undefined> | undefined;
  /** An open sweep allocates its journal when the first register changes. */
  private __isSweeping__ = false;
  /** Revision of the visible sequence, including rewinds of incomplete sweeps. */
  private __revision__ = 0;

  /** Identify the exact register prefix consumed by a projection binding. */
  get revision(): number {
    return this.__revision__;
  }

  /** Occupied slots withdrawn during the current sweep. */
  private readonly __removed__ = new Set<string>();

  /** Number of currently visible registers. */
  get size(): number {
    return this.__cells__.size - this.__removed__.size;
  }

  /** Read a register already installed in this layout. */
  get(key: string): Value | undefined {
    return this.__cells__.get(key)?.value;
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
    this.__revision__++;
    this.__remember__(key);
    this.__removed__.delete(key);
    this.__cells__.set(key, { value });
  }

  /** Connect an earlier immutable register without writing its value again. */
  reuse(key: string, cell: RegisterCell<Value>): void {
    this.__revision__++;
    this.__cells__.set(key, cell);
  }

  /** Remove a register when evaluation or rollback withdraws it. */
  delete(key: string): boolean {
    this.__revision__++;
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
    this.__revision__++;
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
    if (restored) this.__revision__++;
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
