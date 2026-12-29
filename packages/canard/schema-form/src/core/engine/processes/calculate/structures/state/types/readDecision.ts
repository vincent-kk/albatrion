import type { InstanceMap } from './occurrenceTable';

/**
 * Reads what a condition decided or a selection chose, by occurrence, or undefined where it has none. Which decision that
 * is, the one now, the one before the open layout step or the one a row finds where it arrives, is up to whoever passes it.
 */
export interface ReadDecision {
  (id: number): unknown;
  /**
   * The answers read so far, by instance and number: from 0 on the question of an answer of the place, below 0 the occurrence of a
   * joined condition of the instance itself (`-1 - occurrence`). One reading asks the conditions behind each once.
   */
  readonly answers?: Map<InstanceMap, Map<number, unknown>>;
}
