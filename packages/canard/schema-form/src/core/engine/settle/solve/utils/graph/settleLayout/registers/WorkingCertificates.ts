import type { HeldComponent } from './heldComponent';

/** The current register evidence. A withdrawal keeps its old order until acceptance. */
type Completed = Map<number, HeldComponent | undefined>;

/** Edit the checked-out table in place, recording only the first write to each reached component. */
export class WorkingCertificates {
  /** The only table providing visible evidence during discovery. */
  private readonly __completed__: Completed;
  /** Whether rollback must restore a previously selected table. */
  private readonly __isInstalled__: boolean;
  /** Table entries before their first edit in this Solve. */
  private __before__: Completed | undefined;
  /** Removed entries whose tombstones still reserve their old position. */
  private __withdrawnCount__ = 0;

  /** Open the selected table or start one for a previously uncalculated mount. */
  constructor(installed: Completed | undefined) {
    this.__completed__ = installed ?? new Map();
    this.__isInstalled__ = installed !== undefined;
  }

  /** Read one completed component by its bound representative. */
  get(key: number): HeldComponent | undefined {
    return this.__completed__.get(key);
  }

  /** Whether a completed component provides eligible evidence. */
  has(key: number): boolean {
    return this.__completed__.get(key) !== undefined;
  }

  /** The installed count excluding provisional withdrawals. */
  get size(): number {
    return this.__completed__.size - this.__withdrawnCount__;
  }

  /** Update or withdraw one reached component's certificate. */
  set(key: number, value: HeldComponent | undefined): void {
    const completed = this.__completed__;
    const before = completed.get(key);
    if (value === before) return;
    if (this.__isInstalled__) {
      const journal: Completed = (this.__before__ ??= new Map());
      if (!journal.has(key)) journal.set(key, before);
      if (value === undefined) this.__withdrawnCount__++;
      else if (before === undefined && completed.has(key)) this.__withdrawnCount__--;
      completed.set(key, value);
    } else if (value === undefined) completed.delete(key);
    else completed.set(key, value);
  }

  /** Restore the installed evidence after an unsuccessful calculation. */
  undo(): void {
    const journal = this.__before__;
    this.__before__ = undefined;
    this.__withdrawnCount__ = 0;
    for (const [key, before] of journal ?? []) {
      if (before === undefined) this.__completed__.delete(key);
      else this.__completed__.set(key, before);
    }
  }

  /** Publish the closed table with withdrawals removed. */
  commit(): Completed {
    const journal = this.__before__;
    this.__before__ = undefined;
    if (this.__withdrawnCount__ > 0 && journal)
      for (const key of journal.keys())
        if (this.__completed__.get(key) === undefined) this.__completed__.delete(key);
    this.__withdrawnCount__ = 0;
    return this.__completed__;
  }
}
