import type {
  FieldNodeRecord,
  HeldIssue,
  VerdictPlace,
} from '../../../../../structures/record';
import { FALSE_SCHEMA_KEYWORD } from '../../../constants/schemaRouting';
import type { ValidationIssue } from '../../../types/issue';
import { readMissingChildKind } from '../../route/walkValidationIssuePath/readMissingChildKind';
import { listHeldIssues } from '../listHeldIssues';
import type { VerdictVisitor } from '../walkVerdict';

/**
 * Tell of the issues at and below a child that a branch does not have. Those that nobody answers for are left out.
 * @param node - The branch.
 * @param child - The place of the child.
 * @param visitor - Hears of the issues.
 */
export const visitMissingChild = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  child: VerdictPlace,
  { onIssue }: VerdictVisitor<Self>,
): void => {
  const kindBelow = readMissingChildKind(node, child.name, false);
  for (const issue of listHeldIssues(child)) {
    const isForbidden = child.issues.includes(issue) && isForbiddenValue(issue);
    const kind = isForbidden
      ? readMissingChildKind(node, child.name, true)
      : kindBelow;
    if (kind) onIssue(issue, { kind, node });
  }
};

/** Tell whether an issue says that its place must have no value. */
const isForbiddenValue = ({ shownIssue }: HeldIssue): boolean => {
  const { keyword, rejectedKey }: ValidationIssue = shownIssue;
  return keyword === FALSE_SCHEMA_KEYWORD && rejectedKey === undefined;
};
