import type { FieldSource } from './sourceState';

/** Source storage of one displaced working candidate in the current operation. */
export interface SourceCandidate {
  /** Root binding of this candidate. */
  readonly root: FieldSource;
  /** Owned source records, including inactive descendants. */
  readonly tree: ReadonlyMap<string, FieldSource>;
}

/** Change in the selected source at one aligned occurrence in a completed Solve. */
export interface SourceTransition {
  /** Source tree replaced in the working view. */
  readonly previous: FieldSource;
  /** Source tree returning to selection, when it has already worked in this operation. */
  readonly returning?: SourceCandidate;
}

/** Displaced candidates indexed by an occurrence within its owning lifetime. */
export type SourceCandidates = ReadonlyMap<
  string,
  ReadonlyMap<NonNullable<FieldSource['nodeType']>, SourceCandidate>
>;
