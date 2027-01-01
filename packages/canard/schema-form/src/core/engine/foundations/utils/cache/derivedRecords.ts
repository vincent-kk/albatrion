/** Independently filled HostDerived slots; concrete value types stay with their builders. */
export interface HostDerived {
  /** Bounded concrete syntax owned by a runtime; values never contain live lookups. */
  pointerSegments?: unknown;
  childOrderIndex?: unknown;
  declaredNames?: unknown;
  /** The entries of a blueprint node by name, where several nodes stand at one address. */
  entriesByName?: unknown;
  itemEntries?: unknown;
  defaultEffectiveSchema?: unknown;
  effectiveSchemaMemo?: unknown;
  /** Whether a blueprint node can reach a deferred recursive child layout. */
  hasRecursiveInputLayout?: unknown;
  /** Memo for a blueprint node's reserialized effective types. */
  solvedTypeSchemas?: unknown;
}

type SlotValue<Record, Slot extends keyof Record, Value> = Omit<
  Record,
  Slot
> & { [Key in Slot]?: Value };
/**
 * Owners fill only the requested property. The records are keyed by blueprint nodes and tree runtimes. Values keyed by a
 * field node live in that node's own field.
 */
const hostRecords = new WeakMap<object, HostDerived>();

/** Read one host record without preparing any slot. */
export const getHostDerived = <
  Slot extends keyof HostDerived = never,
  Value = never,
>(
  host: object,
): SlotValue<HostDerived, Slot, Value> => {
  let record = hostRecords.get(host);
  if (!record) {
    record = {};
    hostRecords.set(host, record);
  }
  return record as SlotValue<HostDerived, Slot, Value>;
};
