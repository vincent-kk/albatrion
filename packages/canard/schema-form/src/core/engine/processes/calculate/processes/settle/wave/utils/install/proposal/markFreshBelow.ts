import { isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import type { Proposal, ProposedNode } from '../../../types/proposal';
import { markFresh } from './markFresh';

/**
 * Mark the objects of the value a node is given as a whole (`markFresh`). The writes before it can have edited the node at
 * the addresses below it one by one, and what no write has reached is compared with what the form has there.
 * @param fresh - The marked objects; gains those of the value.
 * @param node - The node before it takes the value.
 * @param value - The value.
 */
export function markFreshBelow(
  fresh: Proposal['fresh'],
  { edit, edits }: ProposedNode,
  value: unknown,
): void {
  if (edit.form === 'whole') return markFresh(fresh, value, edit.value);
  // A write makes a container only where none stands, so the value replaces nothing.
  if (edit.form === 'made') return markFresh(fresh, value, undefined);
  if (!isPlainObject(value)) return;
  for (const [name, below] of edits)
    markFreshBelow(fresh, below, getOwnProperty(value, name));
}
