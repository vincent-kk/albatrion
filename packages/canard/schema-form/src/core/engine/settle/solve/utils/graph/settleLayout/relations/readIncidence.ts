import type { EquationReadIndex } from '../../equationDependencies/equationReadIndex';

/** Pointer buckets with no positional order of their own. */
export const readChannels = [
  'published', 'raw', 'inherited', 'defaults', 'initial', 'strategy', 'admission', 'context',
] as const satisfies readonly (keyof EquationReadIndex)[];
