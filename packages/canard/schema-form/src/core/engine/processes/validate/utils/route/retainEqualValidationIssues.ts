import type { FieldNodeRecord } from '../../../../structures/record';
import type { ValidationIssue } from '../../types/issue';
import { isSameIssue } from './isSameIssue';

/**
 * Keep the previous verdict's list when a new verdict says the same, so routing reuses its issue objects.
 * @param node - Validated scope; its root runtime holds the previous verdict, which reset clears.
 * @param issues - Verdict just returned by the validator.
 * @returns The previous list when both have the same length and hold the same issues in order (`isSameIssue`);
 *   otherwise `issues`.
 */
export const retainEqualValidationIssues = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  issues: readonly ValidationIssue[],
): readonly ValidationIssue[] => {
  const previous = node.rootNode.runtime.validationResult?.issues;
  return isSameVerdict(previous, issues) ? previous : issues;
};

/** Whether a recorded verdict, if there is one, holds the issues of the new one item by item and in order. */
const isSameVerdict = (
  previous: readonly unknown[] | undefined,
  next: readonly ValidationIssue[],
): previous is readonly ValidationIssue[] =>
  previous?.length === next.length &&
  next.every((issue, index) => isSameIssue(previous[index], issue));
