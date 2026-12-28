import type { TwinColumn } from '../../../structures/state/types/formerOutput';

/** Where the outputs are that each column of own copies belongs to: the published ones, or those rules and handlers read. */
export const OUTPUT_COLUMNS: Readonly<
  Record<TwinColumn, 'published' | 'solved'>
> = { twin: 'published', solvedTwin: 'solved' };
