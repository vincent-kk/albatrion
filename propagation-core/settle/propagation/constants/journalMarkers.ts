/** Journal marker of an entry that restores by calling a function. */
export const UNDO = {};

/** Journal marker of `markSource`'s undo: a source change (MODEL 345 undoes these for a failed first Solve). */
export const SOURCE = {};

/** Journal marker of a set-aside record's undo (MODEL 84): replayed with the source changes of the Solve that made it. */
export const ASIDE = {};
