import type { Field } from '../types';

/**
 * Bind the group condition's member controls at this concrete object occurrence.
 * @param group - Virtual field whose direct active condition selects these controls.
 * @returns Patches that contribute facets without admitting any member.
 */
export function virtualMemberPatches(group: Field) {
  if (!group.template.virtualMembers || !group.parent) return [];
  return group.parent.children.flatMap((field) => {
    const facets = field.template.virtualMemberFacets?.get(group.name);
    return facets ? [{ field, facets, admitsField: false }] : [];
  });
}
