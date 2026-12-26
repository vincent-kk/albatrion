import type { StaticChoices } from '../../types/staticChoices';

/** Producer-owned schema containers, consumed when shallow freezing finishes. */
export const ownedSchemaValues = new WeakSet<object>();
/** Static projection choices keyed by the produced effective-schema value. */
export const staticChoices = new WeakMap<object, StaticChoices>();
/** Most recent trimmed prefix for one immutable array value. */
export const trimmedArrays = new WeakMap<
  readonly unknown[],
  { end: number; result: readonly unknown[] }
>();
