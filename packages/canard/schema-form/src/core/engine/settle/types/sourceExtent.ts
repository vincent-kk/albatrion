/**
 * What one source edit changed under its source (rule F1): `whole`, the whole subtree of the source; the own entries
 * its writer names (object keys or array indexes), each covering its own subtree; or `none` when no own entry
 * changed. A writer that names no extent records `whole`. A borrowed flag reading inside a recorded extent re-runs.
 */
export type SourceExtent = 'whole' | 'none' | readonly (string | number)[];
