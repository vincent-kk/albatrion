/**
 * Check counters, outside the model: passed to a form at construction by a differential script that prints them.
 * Each field counts one kind of event the script compares against the reference.
 */
export interface Instrument {
  /** Container outputs changed while an input settles. */
  producedChanges: number;
  /** Effective injection writes. */
  injected: number;
  /** Expressions that threw. */
  throws: number;
  /** Stored objects read with undeclared keys. */
  extrasSeen: number;
  /** Local changes that left the output at the path unchanged. */
  quietChanges: number;
  /** Work done for position cells, absent unless a script asks for it. */
  positions?: PositionCounts;
}

/** Work done for position cells, counted for a check script. */
export interface PositionCounts {
  /** Positions visited by `notifyItems` (watch lookups). */
  watchLookups: number;
  /** Cell rebinds at a flush. */
  rebinds: number;
  /** Cell evaluations in `settleCell`. */
  cellEvaluations: number;
  /** Array steps and string steps of the rebinds' resolutions. */
  arraySteps: number;
  stringSteps: number;
  /** Journal entries the rebinds wrote. */
  rebindJournal: number;
}
