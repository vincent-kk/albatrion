import type { InstanceMap } from './occurrenceTable';

/**
 * Reads what a condition decided or a selection chose, by occurrence, or undefined where it has none. Which decision that
 * is, the one now, the one before the open layout step or the one a row finds where it arrives, is up to whoever passes it.
 */
export interface ReadDecision {
  (id: number): unknown;
  /**
   * The answers read so far, by instance and by a number for each: the question of the place, or -1 less the occurrence of the
   * instance itself. One reading asks the conditions behind each answer once.
   */
  readonly answers?: Map<InstanceMap, Map<number, unknown>>;
}
