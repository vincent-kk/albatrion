import type { NodeStateFlags } from '../../../../foundations/types/state';
import type { FieldNodeRecord } from '../../../../structures/record';
import { writeSubtreeState } from './utils/writeSubtreeState';

/**
 * Patch interaction flags on every live occurrence in a subtree.
 * @param node - Root of the affected subtree
 * @param state - Own-key flags applied to each occurrence
 * @returns Nothing; one wave follows the whole traversal outside an entry
 */
export const dispatchSetSubtreeState = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  state: NodeStateFlags,
): void => writeSubtreeState(node, () => state, state);
