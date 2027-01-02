import type { FieldNodeRecord } from '../../../../structures/record';
import { writeSubtreeState } from './utils/writeSubtreeState';

/**
 * Clear interaction flags on every live occurrence in a subtree.
 * @param node - Root of the affected subtree
 * @returns Nothing; one wave follows the whole traversal outside an entry
 */
export const dispatchClearSubtreeState = <Self extends FieldNodeRecord<Self>>(
  node: Self,
): void => writeSubtreeState(node, (previous) => previous);
