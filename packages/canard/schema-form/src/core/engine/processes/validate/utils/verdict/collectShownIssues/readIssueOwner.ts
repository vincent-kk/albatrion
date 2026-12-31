import type { FieldNodeRecord, HeldIssue } from '../../../../../structures/record';
import type { ValidationIssue } from '../../../types/issue';

/**
 * Find the node that answers for an issue. A key that is refused in a value edited as one is the matter of the nearest node with
 * fields above, every other issue that of the node itself.
 * @param issue - The issue.
 * @param node - The node that its address leads to.
 */
export const readIssueOwner = <Self extends FieldNodeRecord<Self>>(
  { shownIssue }: HeldIssue,
  node: Self,
): Self => {
  const { rejectedKey }: ValidationIssue = shownIssue;
  let owner = node;
  if (rejectedKey)
    while (owner.__parent__ && owner.__childrenByName__ === null)
      owner = owner.__parent__;
  return owner;
};
