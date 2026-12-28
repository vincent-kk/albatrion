import type { ProposalNode } from '../../../types/proposal';

/**
 * Create the node of an address no write of the wave has reached yet.
 * @param ownerKind - Who has the address.
 * @param id - The field, or the container that has the address itself.
 * @param name - The key or the position in that container, empty for a field.
 * @param value - What the container has there; such an address is always proposed as a whole.
 * @returns The node, without an edit.
 */
export function createNode(
  ownerKind: ProposalNode['ownerKind'],
  id: number,
  name = '',
  value?: unknown,
): ProposalNode {
  return {
    ownerKind,
    id,
    name,
    edit: ownerKind === 'field' ? { form: 'stands' } : { form: 'whole', value },
    edits: new Map(),
    writes: [],
  };
}
