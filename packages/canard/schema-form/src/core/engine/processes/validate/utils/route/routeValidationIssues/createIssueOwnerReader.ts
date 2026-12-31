import type { Fn } from '@aileron/declare';

import { VALIDATION_DESTINATION_UNBOUND } from '@/schema-form/core/engine/foundations/constants/validationDestination';

import type { FieldNodeRecord } from '../../../../../structures/record';
import type { ValidationIssue } from '../../../types/issue';
import type { ValidationIssueDestination } from '../walkValidationIssuePath';
import { createIssueDestinationReader } from './createIssueDestinationReader';

/** The node that shows an issue, and where the path of the issue led. */
export interface IssueOwner<Self> {
  /** The node, which for a rejected key is the nearest one with children. */
  readonly node: Self;
  /** Where the path ends. */
  readonly destination: ValidationIssueDestination<Self>;
}

/**
 * Create the reader that finds who shows an issue, for one routing pass.
 * @param root - Live form root the data paths start from.
 * @returns A function that gives undefined for an issue nobody shows.
 */
export const createIssueOwnerReader = <Self extends FieldNodeRecord<Self>>(
  root: Self,
): Fn<[issue: ValidationIssue], IssueOwner<Self> | undefined> => {
  const findDestination = createIssueDestinationReader(root);
  return (issue) => {
    const destination = findDestination(issue);
    if (!destination) return undefined;
    let { node } = destination;
    if (
      issue.rejectedKey &&
      destination.kind !== VALIDATION_DESTINATION_UNBOUND
    )
      while (node.__parent__ && node.__childrenByName__ === null)
        node = node.__parent__;
    return { node, destination };
  };
};
