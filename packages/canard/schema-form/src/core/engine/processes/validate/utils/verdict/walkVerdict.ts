import { hasOwnProperty } from '@winglet/common-utils/lib';

import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';
import { VALIDATION_DESTINATION_OWN } from '@/schema-form/core/engine/foundations/constants/validationDestination';

import type {
  FieldNodeRecord,
  HeldIssue,
  VerdictPlace,
} from '../../../../structures/record';
import type { ValidationIssueDestination } from '../route/walkValidationIssuePath';
import { listHeldIssues } from './listHeldIssues';
import { visitMissingChild } from './walkVerdict/visitMissingChild';

/** What is told of the nodes and issues on the way. */
export interface VerdictVisitor<Self> {
  /** Called for each node whose place or one above a validation was asked for, before the issues there. */
  readonly onJudgedNode: (node: Self) => void;
  /** Called for each issue that some node edits, with the node that its address leads to. */
  readonly onIssue: (
    issue: HeldIssue,
    destination: ValidationIssueDestination<Self>,
  ) => void;
}

/**
 * Walk the nodes and the places of the data together, as far as something is kept of them. `walkValidationIssuePath` answers the same
 * for one address.
 * @param node - The node.
 * @param place - Its place.
 * @param visitor - Hears of the nodes and issues, each node before those below it.
 * @param isJudgedAbove - Whether a validation was asked for a place above.
 */
export const walkVerdict = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  place: VerdictPlace,
  visitor: VerdictVisitor<Self>,
  isJudgedAbove = false,
): void => {
  const isJudged = isJudgedAbove || place.isJudged;
  if (isJudged) visitor.onJudgedNode(node);
  for (const issue of place.issues)
    visitor.onIssue(issue, { kind: VALIDATION_DESTINATION_OWN, node });
  if (node.behavior.type === NODE_TYPE_VIRTUAL) return;
  const { __childrenByName__: fields } = node;
  for (const [name, child] of place.children)
    if (fields === null)
      for (const issue of listHeldIssues(child))
        visitor.onIssue(issue, { kind: 'terminal', node });
    else if (hasOwnProperty(fields, name) && fields[name])
      walkVerdict(fields[name], child, visitor, isJudged);
    else visitMissingChild(node, child, visitor);
};
