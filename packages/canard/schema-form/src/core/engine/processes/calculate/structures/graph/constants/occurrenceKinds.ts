/** An object field with declared children. */
export const OBJECT = 0;

/** A value field: a scalar, a union of kinds, or a terminal object or array; its reading follows. */
export const LEAF = 1;

/** An array field; its items are instances of an item template. */
export const ARRAY = 2;

/** A `controls.visible` flag of its owner field: a derived boolean outside the value tree. */
export const FLAG = 3;

/** One context key read by some expression. */
export const CONTEXT = 4;

/** A presence gate: a field's own `controls.active` or a branch's `controls.active`. */
export const GATE = 5;

/** A virtual group: a source-less node beside its object's children, outside the published tree. */
export const VIRTUAL = 6;

/** A position cell: the value at an address with position steps, read by expressions; not a field. */
export const CELL = 7;

/** The selected contribution facts at an address. */
export const SELECTION = 8;

/** What a condition reads at a name no declaration offers: a key some object holds for itself; not a field. */
export const KEY = 9;

/** An immutable missing value for a relative read above the root. */
export const ABSENT = 10;

/** What a list shows of the rows that are not there yet: a presentation rule of the list whose result is no yes or no. */
export const ABSENT_ROWS = 11;
