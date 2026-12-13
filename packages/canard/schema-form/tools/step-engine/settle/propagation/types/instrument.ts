/**
 * Check counters, outside the model: passed to a form at construction by a differential script that prints them.
 * Each field counts one kind of event the script compares against the reference.
 */
export interface Instrument {
  /** Commit-rule restores applied. */
  restores: number;
  /** Commit-rule departures applied. */
  departures: number;
  /** Container outputs changed during Solve. */
  producedChanges: number;
  /** Effective injection writes. */
  injected: number;
  /** Expressions that threw. */
  throws: number;
  /** Loop sweeps run after a changed sweep. */
  repeats: number;
  /** Stored objects read with undeclared keys. */
  extrasSeen: number;
  /** Local changes that left the output at the path unchanged. */
  quietChanges: number;
  /** Default fills that took a group element. */
  groupDefaults: number;
  /** Defaults that waited behind another pending field. */
  waited: number;
  /** Rule P1a counts, absent unless a script asks for them. */
  positions?: PositionCounts;
}

/** Rule P1a counts a check script compares with the rule's formulas. */
export interface PositionCounts {
  /** Positions visited by `notifyItems` (watch lookups). */
  watchLookups: number;
  /** Cell rebinds at a flush. */
  rebinds: number;
  /** Cell evaluations in `propagate`. */
  cellEvaluations: number;
  /** Array steps and string steps of the rebinds' resolutions. */
  arraySteps: number;
  stringSteps: number;
  /** Journal entries the rebinds wrote. */
  rebindJournal: number;
}
