import type { FieldNodeRecord } from '../../../../../structures/record';
import type { ValidationIssue } from '../../../types/issue';
import type { RoutingPass } from './createRoutingPass';

/**
 * Join the verdicts that are in effect once a validation covered a part of the form: its own for that part, and the former ones for
 * the rest.
 * @param pass - The routing pass of the validation.
 * @param former - The issues in effect before.
 * @param issues - The verdict, which is one of the whole form.
 * @returns The issues in effect, those of one node in the order of the verdict they come from.
 */
export const joinEffectiveIssues = <Self extends FieldNodeRecord<Self>>(
  { findOwner, inScope }: RoutingPass<Self>,
  former: readonly ValidationIssue[],
  issues: readonly ValidationIssue[],
): readonly ValidationIssue[] => {
  const isCovered = (issue: ValidationIssue): boolean => {
    const owner = findOwner(issue);
    return owner !== undefined && inScope(owner.node);
  };
  return [
    ...former.filter((issue) => !isCovered(issue)),
    ...issues.filter(isCovered),
  ];
};
