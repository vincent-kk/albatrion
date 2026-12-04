/** Mutable access to the ordered registers of one layout. */
export interface RegisterTable<Value> extends ReadonlyMap<string, Value> {
  /** Revision of the installed cells when the runtime can identify each mutation. */
  readonly revision?: number;
  /** Replace the current register at a reached address. */
  set(key: string, value: Value): void;
  /** Remove a register from the current layout. */
  delete(key: string): boolean;
  /** Discard all cells of a failed sweep before installing its complete prefix. */
  clear(): void;
}
