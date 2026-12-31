import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { FieldNodeRecord } from '../../../../structures/record';
import type { ValidationIssue } from '../../types/issue';
import { placeValidationIssues } from './placeValidationIssues';
import { createRoutingPass } from './routeValidationIssues/createRoutingPass';
import { joinEffectiveIssues } from './routeValidationIssues/joinEffectiveIssues';
import { updateFieldNodeGlobalErrors } from './updateFieldNodeGlobalErrors';

/**
 * Take a verdict: show its issues across the requested subtrees, and keep it for the form and for what changes hands later.
 * @param targets - Same-root scopes being validated; unselected siblings keep their issues.
 * @param issues - Ordered whole-schema verdict retained at form level.
 * @returns Union of changed nodes; a singleton scope retains the single-target result.
 */
export const routeValidationIssues = <Self extends FieldNodeRecord<Self>>(
  targets: Iterable<Self>,
  issues: readonly ValidationIssue[],
): Set<Self> => {
  const scopes = [...targets];
  if (scopes.length === 0) return new Set();
  const root = scopes[0].rootNode;
  const runtime = root.runtime;
  const pass = createRoutingPass(root, scopes);
  const changed = placeValidationIssues(scopes, issues, pass);
  runtime.effectiveValidationErrors = scopes.includes(root)
    ? issues
    : joinEffectiveIssues(
        pass,
        runtime.effectiveValidationErrors ?? EMPTY_ARRAY,
        issues,
      );
  if (runtime.routedValidationErrors !== issues) {
    runtime.routedValidationErrors = issues;
    runtime.hasValidationListChanged = true;
    updateFieldNodeGlobalErrors(root);
  }
  return changed;
};
