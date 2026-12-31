import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { isTreeRecord } from '../../../../structures/record';
import type { FieldNodeRecord } from '../../../../structures/record';
import type { ValidationIssue } from '../../types/issue';
import { createValidationScope } from './createValidationScope';
import { groupIssuesByOwner } from './groupIssuesByOwner';
import { isWithinPaths } from './isWithinPaths';
import { listValidationScopes } from './listValidationScopes';
import { replaceScopedUnboundValidationIssues } from './replaceScopedUnboundValidationIssues';
import { addValidatedPaths } from './routeValidationIssues/addValidatedPaths';
import { collectRoutedChanges } from './routeValidationIssues/collectRoutedChanges';
import { joinEffectiveIssues } from './routeValidationIssues/joinEffectiveIssues';
import { updateFieldNodeGlobalErrors } from './updateFieldNodeGlobalErrors';

/** Annotates the lazily created `validationErrors`; an argument-less `new Map()` would be `Map<any, any>`. */
type ValidationErrors = Map<unknown, readonly unknown[]>;

/**
 * Take a verdict: show its issues across the requested subtrees in one pass, and keep it for the form and for what changes hands later
 * (`placeKeptIssues`).
 * @param targets - Same-root scopes being validated; unselected siblings keep their issues.
 * @param issues - Ordered whole-schema verdict retained at form level.
 * @returns Union of changed nodes; a singleton scope retains the single-target result.
 */
export const routeValidationIssues = <Self extends FieldNodeRecord<Self>>(
  targets: Iterable<Self>,
  issues: readonly ValidationIssue[],
): Set<Self> => {
  const scopes = listValidationScopes([...targets]);
  if (scopes.length === 0) return new Set();
  const root = scopes[0].rootNode;
  const { runtime } = root;
  const inScope = createValidationScope(scopes);
  const { own, unbound } = groupIssuesByOwner(root, issues, inScope);
  const before: ValidationErrors = runtime.validationErrors ?? new Map();
  const next = new Map<unknown, readonly unknown[]>(before);
  for (const node of before.keys())
    if (isTreeRecord<Self>(node, runtime) && inScope(node)) next.delete(node);
  for (const [node, list] of own) next.set(node, list);
  const changed = collectRoutedChanges<Self>(runtime, before, next, inScope);
  runtime.validationErrors = next;
  replaceScopedUnboundValidationIssues(root, unbound, inScope);
  if (runtime.validationChangedNodes)
    for (const node of changed) runtime.validationChangedNodes.add(node);
  else runtime.validationChangedNodes = changed;
  for (const node of changed) runtime.combinedErrors?.delete(node);
  const paths = new Set(scopes.map(({ path }) => path));
  runtime.effectiveValidationErrors = paths.has(root.path)
    ? issues
    : joinEffectiveIssues(
        runtime.effectiveValidationErrors ?? EMPTY_ARRAY,
        issues,
        (path) => isWithinPaths(path, paths),
      );
  runtime.validatedPaths = addValidatedPaths(runtime.validatedPaths, paths);
  if (runtime.routedValidationErrors !== issues) {
    runtime.routedValidationErrors = issues;
    runtime.hasValidationListChanged = true;
    updateFieldNodeGlobalErrors(root);
  }
  return changed;
};
