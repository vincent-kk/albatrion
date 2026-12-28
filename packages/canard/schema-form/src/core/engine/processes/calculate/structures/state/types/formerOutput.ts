/** The engine's own copy of the output of a container (`OccurrenceTable.twin`): an array or a plain object. */
export type Twin = Record<string, unknown> | unknown[];

/** What the own copy of a container held before the open input first touched it. */
export interface FormerOutput {
  /**
   * The copy itself, or null where there was none. It stays the one in use, and is edited in place, until the container is
   * built in full; from then on nothing edits it.
   */
  readonly twin: Twin | null;
  /**
   * What stood at each place of that copy that was patched since, by position or name; undefined where nothing stood. The
   * places that are missing here still hold what they did. No map until a place is patched.
   */
  places: Map<string | number, unknown> | undefined;
  /** How many rows a list showed without the empty ones at its end (`readFormerEnd`); undefined until somebody asks. */
  end: number | undefined;
}
