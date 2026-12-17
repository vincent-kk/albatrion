/** Journal entry kind (`State.journalKind`) of a column write: undone by putting the earlier value back. */
export const WRITE = 0;

/** Journal entry kind of an entry that restores by calling its function (`State.journalUndo`). */
export const UNDO = 1;

/** Journal entry kind of `markSource`'s undo: a source change (MODEL 345 undoes these for a failed first Solve). */
export const SOURCE = 2;

/** Journal entry kind of a set-aside record's undo (MODEL 84): replayed with the source changes of the Solve that made it. */
export const ASIDE = 3;
