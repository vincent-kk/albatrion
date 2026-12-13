import type { RegisterCell } from '../../../../types/checkpointRegister';
import type { RegisterTable } from '../../../../types/registerTable';

/** Operations on one register channel of the same occurrence rows. */
export interface RegisterChannel<Value, Cell extends RegisterCell<Value>> {
  /** Read the cell at a bound key in the draft rows, independent of prefix. */
  read(key: string): Cell | undefined;
  /** Install a replacement cell at that bound key in the draft rows. */
  write(key: string, cell: Cell | undefined): void;
  /** Construct a result for an equation that has just executed. */
  make(value: Value, order: number): Cell;
  /** Interpret a certified cell at its replay boundary. */
  readHeld?(cell: Cell): Value;
}

/** First cell and installation coordinate of a sweep's edited register. */
interface Undo<Cell> {
  readonly cell: Cell | undefined;
  readonly position: number | undefined;
}

/** A fixed checkpoint prefix opened by the relation at layout entry. */
interface InheritedCells<Cell> {
  /** Read a still-eligible occurrence without exposing the draft row. */
  read(key: string): Cell | undefined;
  /** Resolve canonical installation order on explicit observation. */
  keys(): Iterable<string>;
  /** Convert completed formula proposals into holds at a new Solve boundary. */
  isHeld?(key: string, cell: Cell): boolean;
}

/** Prefix and sweep state over a channel supplied by the occurrence rows. */
export class RowRegisterAccess<Value, Cell extends RegisterCell<Value>>
  implements RegisterTable<Value> {
  /** Visibility and order. Zero identifies a cell created by this prefix. */
  private __positions__: Map<string, number> | undefined;
  /** Next installation position in this layout. */
  private __nextPosition__ = 1;
  /** First touched cell per key in the open sweep. */
  private __sweep__: Map<string, Undo<Cell>> | undefined;
  /** A sweep opens without allocating a journal. */
  private __isSweeping__ = false;
  /** Number of visible changes, including rollback. */
  private __revision__ = 0;
  /** Checkpoint cells that do not require individual replay. */
  private __inherited__: InheritedCells<Cell> | undefined;

  /**
   * Bind all value reads and writes to the row channel.
   * @param __channel__ - Working copy of the checkpoint's occurrence cells
   */
  constructor(private readonly __channel__: RegisterChannel<Value, Cell>) {}

  /** Current prefix identity for projection bindings. */
  get revision(): number { return this.__revision__; }

  /** Supply immutable predecessor cells until the reached layout replaces them. */
  inherit(cells: InheritedCells<Cell>): void { this.__inherited__ = cells; }

  /** Number of keys reached and still visible in this layout. */
  get size(): number { return this.__inherited__ ? this.__observe__().size : this.__positions__?.size ?? 0; }

  /** Test whether a key has been installed in this prefix. */
  has(key: string): boolean { return this.readCell(key) !== undefined; }

  /** Read a canonical register when its writer has reached the prefix. */
  get(key: string): Value | undefined {
    const cell = this.readCell(key);
    if (cell === undefined) return undefined;
    return this.__isHeld__(key, cell) && this.__channel__.readHeld
      ? this.__channel__.readHeld(cell)
      : cell.value;
  }

  /** Read the physical cell only when its writer reached the prefix. */
  readCell(key: string): Cell | undefined {
    const position = this.__positions__?.get(key);
    if (position === undefined) return this.__inherited__?.read(key);
    return Number.isNaN(position) ? undefined : this.__channel__.read(key);
  }

  /** Read comparison evidence regardless of whether this writer has reached the prefix. */
  readCandidate(key: string): Cell | undefined {
    return this.__channel__.read(key);
  }

  /** Assign a new cell while retaining an existing installation coordinate. */
  replace(key: string, makeCell: (order: number) => Cell): void {
    this.__install__(key, makeCell(this.__installationOrder__(key)), 0);
  }

  /** Change the evidence of a register that still contributes no visible decision. */
  writeCandidate(key: string, cell: Cell | undefined): void {
    this.__remember__(key);
    this.__channel__.write(key, cell);
  }

  /** Install the result of a reached equation. */
  set(key: string, value: Value): void {
    const order = this.__installationOrder__(key);
    this.__install__(key, this.__channel__.make(value, order), 0);
  }

  /** Make a verified earlier cell visible without copying its value. */
  reuse(key: string, cell: Cell, isHeld = true): void {
    const order = this.__installationOrder__(key);
    const keepsOwnership = !isHeld && this.hasPrivateCell(key) && this.__channel__.read(key) === cell;
    this.__install__(key, cell, isHeld ? -order : keepsOwnership ? 0 : order);
  }

  /** Test whether the visible cell was created by this prefix and has never been sealed. */
  hasPrivateCell(key: string): boolean {
    return this.__positions__?.get(key) === 0;
  }

  /** Read whether this prefix interprets the cell as a held result. */
  isHeld(key: string): boolean {
    const cell = this.readCell(key);
    return cell !== undefined && this.__isHeld__(key, cell);
  }

  /** Resolve proposal status using the cell already opened by this observation. */
  private __isHeld__(key: string, cell: Cell): boolean {
    const position = this.__positions__?.get(key);
    if (position !== undefined) return position < 0;
    return this.__inherited__?.isHeld?.(key, cell) === true;
  }

  /** Hide the predecessor's contribution at its next canonical evaluation position. */
  mask(key: string): boolean {
    if (!this.has(key)) return false;
    this.__revision__++;
    this.__remember__(key);
    (this.__positions__ ??= new Map()).set(key, NaN);
    return true;
  }

  /** Withdraw a register from the current prefix. */
  delete(key: string): boolean {
    this.__revision__++;
    if (!this.has(key)) return false;
    this.__remember__(key);
    this.__channel__.write(key, undefined);
    if (this.__inherited__) (this.__positions__ ??= new Map()).set(key, NaN);
    else this.__positions__?.delete(key);
    return true;
  }

  /** Withdraw the visible prefix. */
  clear(): void {
    for (const key of this.keys()) this.delete(key);
  }

  /** Open the undo scope of precisely one canonical sweep. */
  beginSweep(): void { this.__isSweeping__ = true; }

  /** Keep the complete sweep or restore only that sweep's edited keys. */
  finishSweep(rollback: boolean): number {
    let restored = 0;
    if (rollback && this.__sweep__)
      for (const [key, before] of this.__sweep__) {
        const previous = before.position === undefined ? this.__inherited__?.read(key) :
          Number.isNaN(before.position) ? undefined : before.cell;
        const current = this.readCell(key);
        if ((current === undefined) !== (previous === undefined) ||
          !Object.is(current?.value, previous?.value))
          restored++;
        this.__channel__.write(key, before.cell);
        if (before.position === undefined) this.__positions__?.delete(key);
        else this.__positions__?.set(key, before.position);
      }
    if (restored) this.__revision__++;
    this.__sweep__ = undefined;
    this.__isSweeping__ = false;
    return restored;
  }

  /** Enumerate keys in actual installation order, including reinsertion. */
  keys(): ReturnType<Map<string, Value>['keys']> { return this.__observe__().keys(); }

  /** Enumerate the current value sequence on explicit collection observation. */
  values(): ReturnType<Map<string, Value>['values']> { return this.__observe__().values(); }

  /** Enumerate the current register entries on explicit collection observation. */
  entries(): ReturnType<Map<string, Value>['entries']> { return this.__observe__().entries(); }

  /** Visit entries in installation order. */
  forEach(
    callback: (value: Value, key: string, table: ReadonlyMap<string, Value>) => void,
    receiver?: unknown,
  ): void {
    for (const [key, value] of this.__observe__()) callback.call(receiver, value, key, this);
  }

  /** Iterate the existing entries in installation order. */
  [Symbol.iterator](): ReturnType<Map<string, Value>['entries']> { return this.entries(); }

  /** Observe only reached live entries, in order even after a sweep rewind. */
  private __observe__(): Map<string, Value> {
    if (this.__inherited__) {
      const observation = new Map<string, Value>();
      for (const key of this.__inherited__.keys()) {
        const cell = this.readCell(key);
        if (cell) observation.set(key, this.__isHeld__(key, cell) && this.__channel__.readHeld
          ? this.__channel__.readHeld(cell)
          : cell.value);
      }
      return observation;
    }
    const entries: [string, number, number, Cell][] = [];
    for (const [key, position] of this.__positions__ ?? []) {
      const cell = this.__channel__.read(key);
      if (cell) entries.push([key, Math.abs(position) || cell.order, position, cell]);
    }
    entries.sort((left, right) => left[1] - right[1]);
    const observation = new Map<string, Value>();
    for (const [key, , position, cell] of entries)
      observation.set(key, position < 0 && this.__channel__.readHeld
        ? this.__channel__.readHeld(cell) : cell.value);
    return observation;
  }

  /** Install current presence separately from the row's retained result. */
  private __install__(key: string, cell: Cell, position: number): void {
    this.__revision__++;
    this.__remember__(key);
    (this.__positions__ ??= new Map()).set(key, position);
    this.__channel__.write(key, cell);
  }

  /** Resolve a replacement's existing order or assign a later position on insertion. */
  private __installationOrder__(key: string): number {
    const position = this.__positions__?.get(key);
    if (position === undefined) return this.__inherited__?.read(key)?.order ?? this.__nextPosition__++;
    if (Number.isNaN(position)) return this.__nextPosition__++;
    return Math.abs(position) || this.__channel__.read(key)?.order || this.__nextPosition__++;
  }

  /** Capture the first edit, including the prior visibility of an inherited cell. */
  private __remember__(key: string): void {
    if (this.__isSweeping__ && !this.__sweep__?.has(key))
      (this.__sweep__ ??= new Map()).set(key, {
        cell: this.__channel__.read(key),
        position: this.__positions__?.get(key),
      });
  }
}
