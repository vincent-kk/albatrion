/** Journal entry kind (`State.journalKind`) of a column write: undone by putting the earlier value back. */
export const WRITE = 0;

/** Journal entry kind of an entry that restores by calling its function (`State.journalUndo`). */
export const UNDO = 1;
