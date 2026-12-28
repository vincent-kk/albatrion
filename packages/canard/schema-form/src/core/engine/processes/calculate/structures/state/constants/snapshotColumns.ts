import { JOURNALED_COLUMNS } from './journaledColumns';

/**
 * The columns that decide what a form shows, which the snapshot keeps for itself. A reading that comes to depend on
 * another column adds it here. Left out, a change of that column alone would ask no reader again, and the snapshot would
 * keep the value of a discarded input.
 */
export const SNAPSHOT_COLUMNS = ['live', 'solved', 'stored', 'ownRows', 'members'] as const;

/** The bits of those columns in `savedColumns`. */
export const SNAPSHOT_BITS = SNAPSHOT_COLUMNS.reduce(
  (bits, name) => bits | JOURNALED_COLUMNS[name],
  0,
);
