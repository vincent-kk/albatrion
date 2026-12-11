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
}
