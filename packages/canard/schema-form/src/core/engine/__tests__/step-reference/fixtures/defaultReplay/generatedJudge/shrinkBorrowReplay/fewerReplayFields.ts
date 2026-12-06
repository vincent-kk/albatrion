import type { ReplayScene } from '../../types';
import { fewerDeclarations } from './fewerReplayFields/fewerDeclarations';

/**
 * Try removing one authored property, including declarations inside nested
 * variants, items and conditional branches.
 * @param schema - One generated schema, potentially containing authored functions
 * @returns Schemas with one fewer field and the other declarations in order
 */
export function* fewerReplayFields(schema: ReplayScene['schema']): Iterable<ReplayScene['schema']> {
  for (const candidate of fewerDeclarations(schema)) yield candidate as ReplayScene['schema'];
}
