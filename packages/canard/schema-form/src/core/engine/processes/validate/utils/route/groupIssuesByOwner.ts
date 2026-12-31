import { VALIDATION_DESTINATION_UNBOUND } from '@/schema-form/core/engine/foundations/constants/validationDestination';

import type { FieldNodeRecord } from '../../../../structures/record';
import { VALIDATION_DESTINATION_MISSING_FINAL } from '../../constants/validationDestination';
import type { ValidationIssue } from '../../types/issue';
import { createUnionBranchActivity } from './createUnionBranchActivity';
import { createIssueOwnerReader } from './groupIssuesByOwner/createIssueOwnerReader';
import { isOffUnionBranchIssue } from './isOffUnionBranchIssue';

/** The issues of one pass by the node that shows them. */
export interface IssueGroups<Self> {
  /** Issues at a value that the node edits. */
  readonly own: Map<Self, ValidationIssue[]>;
  /** Issues below the node at a place that has no field. */
  readonly unbound: Map<Self, ValidationIssue[]>;
}

/**
 * Give each issue to the node that edits the place it tells of, as the tree is now. An issue that nobody shows is left out: one at a
 * declared field that is not there, and one of a branch that is not open.
 * @param root - Live form root the data paths start from.
 * @param issues - The issues, in the order the lists keep.
 * @param accepts - Whether a node takes issues in this pass.
 */
export const groupIssuesByOwner = <Self extends FieldNodeRecord<Self>>(
  root: Self,
  issues: Iterable<ValidationIssue>,
  accepts: (node: Self) => boolean,
): IssueGroups<Self> => {
  const groups: IssueGroups<Self> = { own: new Map(), unbound: new Map() };
  const isActive = createUnionBranchActivity(root);
  const findOwner = createIssueOwnerReader(root);
  for (const issue of issues) {
    const owner = findOwner(issue);
    if (!owner || !accepts(owner.node)) continue;
    const { node, destination } = owner;
    const isUnbound = destination.kind === VALIDATION_DESTINATION_UNBOUND;
    if (
      isOffUnionBranchIssue(
        issue,
        destination.node,
        root.runtime.blueprint,
        isActive,
        isUnbound || destination.kind === VALIDATION_DESTINATION_MISSING_FINAL,
      )
    )
      continue;
    const lists = isUnbound ? groups.unbound : groups.own;
    const list = lists.get(node);
    if (list) list.push(issue);
    else lists.set(node, [issue]);
  }
  return groups;
};
