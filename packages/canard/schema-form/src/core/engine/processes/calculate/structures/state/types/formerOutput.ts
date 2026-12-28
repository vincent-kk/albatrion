/** The engine's own copy of the output of a container (`OccurrenceTable.twin`): an array or a plain object. */
export type Twin = Record<string, unknown> | unknown[];

/** Which outputs a copy belongs to: the published ones (`twin`), or those rules and handlers read (`solvedTwin`). */
export type TwinColumn = 'twin' | 'solvedTwin';

/** What the own copy of a container held before the commit repaired it. */
export interface FormerOutput {
  /** The copy itself, or null where there was none. The commit edits it in place unless it builds the container in full. */
  readonly twin: Twin | null;
  /**
   * What stood at each place of that copy that was patched since, by position or name; undefined where nothing stood. The
   * places that are missing here still hold what they did. No map until a place is patched.
   */
  places: Map<string | number, unknown> | undefined;
  /** How many rows a list showed without the empty ones at its end (`OccurrenceTable.twinEnd`, else `readFormerEnd`). */
  end: number | undefined;
}
