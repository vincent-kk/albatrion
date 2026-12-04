/** Mutable access to the ordered registers of one layout. */
export interface RegisterTable<Value> extends ReadonlyMap<string, Value> {
  /** Record the current install prefix on the newly allocated projection root. */
  pinSupply?(root: object): void;
  /** Read a scalar supply that was eligible at the given root's install prefix. */
  readDeferredSupply?(key: string, root: object): Value | undefined;
  /** Replace the current register at a reached address. */
  set(key: string, value: Value): void;
  /** Remove a register from the current layout. */
  delete(key: string): boolean;
  /** Discard all cells of a failed sweep before installing its complete prefix. */
  clear(): void;
}
