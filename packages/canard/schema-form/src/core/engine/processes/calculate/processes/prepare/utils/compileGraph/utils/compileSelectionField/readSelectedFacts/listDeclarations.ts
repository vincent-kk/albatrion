import type { ContributionInput, EdgeInput } from '../../../../../../../structures/contract/types/graphInput';
import type { AppliedContributions } from '../../../../../../../structures/graph/types/selection';

/**
 * List the declarations that apply once each, although several nodes of an address can hold one: it supplies the field once. A
 * declaration has its own kinds in each node and can have none in some, so what stands for it is a copy with kinds: that of the node
 * which gives the field its row, else the first one.
 * @param selected - The contributions that apply, one for each node that holds a declaration.
 * @param edge - The node that gives the field its row, unless that is the first one.
 * @returns The declarations in the order in which they apply.
 */
export function listDeclarations(
  selected: AppliedContributions['contributions'],
  edge: EdgeInput | undefined,
): readonly ContributionInput[] {
  const listed = new Map<number, ContributionInput>();
  const ofRow = new Set<number>();
  for (const { edge: holder, input } of selected) {
    const { id, kinds } = input;
    const isOfRow = kinds !== undefined && holder === edge && !ofRow.has(id);
    if (isOfRow) ofRow.add(id);
    const former = listed.get(id);
    if (!former || isOfRow || (kinds && !former.kinds)) listed.set(id, input);
  }
  return Object.freeze([...listed.values()]);
}
