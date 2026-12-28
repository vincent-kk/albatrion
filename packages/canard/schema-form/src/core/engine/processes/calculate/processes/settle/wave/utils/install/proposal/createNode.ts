import type { ProposalNode } from '../../../types/proposal';

/**
 * Create the node of an address no write of the wave has reached yet.
 * @param owner - Who has the address.
 * @param id - The field, or the container that has the address itself.
 * @param name - The key or the position in that container, empty for a field.
 * @param value - What the container has there; such an address is always proposed as a whole.
 * @returns The node, without an edit.
 */
export function createNode(
  owner: ProposalNode['owner'],
  id: number,
  name = '',
  value?: unknown,
): ProposalNode {
  return {
    owner,
    id,
    name,
    edits: new Map(),
    writes: [],
    isWhole: owner === 'container',
    value,
    isOpened: false,
    isCalculated: false,
  };
}
