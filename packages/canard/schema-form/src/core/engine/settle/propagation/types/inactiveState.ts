import type { InactiveEntry } from '../../types/engineContract/formEngine';

/** One live owner's projection of the nonempty inactive blocks contributed by its immediate children. */
export interface InactiveOwner {
  /** Nonempty child blocks by occurrence. */
  readonly blocks: Map<number, readonly InactiveEntry[]>;
  /** Flat entries in publication order. */
  readonly entries: readonly InactiveEntry[];
}

/** The separately published kept-list projection for a conditional form. */
export interface InactiveState {
  /** Live owner projections by lifetime ref. */
  readonly owners: Map<number, InactiveOwner>;
  /** Outermost entries from the preceding boundary, shareable by every listing owner. */
  entriesByPath: Map<string, InactiveEntry>;
}
