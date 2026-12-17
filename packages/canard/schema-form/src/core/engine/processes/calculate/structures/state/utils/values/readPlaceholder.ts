import { NT_ARRAY, NT_OBJECT } from '../../../graph/constants/nodeTypes';

/**
 * Give the placeholder of an absent array item output (MODEL line 140): null for a leaf, `{}` or `[]` for a
 * container.
 * @param ntype - The item template's node type, an `NT_*` constant.
 */
export function readPlaceholder(ntype: number): unknown {
  return ntype === NT_OBJECT ? {} : ntype === NT_ARRAY ? [] : null;
}
