import { isArray } from '@winglet/common-utils/filter';

import {
  VALIDATION_DESTINATION_UNBOUND,
} from '@/schema-form/core/engine/foundations/constants/validationDestination';

import { isTreeRecord } from '../../../../structures/record';
import type { FieldNodeRecord } from '../../../../structures/record';
import { VALIDATION_DESTINATION_MISSING_FINAL } from '../../constants/validationDestination';
import type { ValidationIssue } from '../../types/issue';
import { createUnionBranchActivity } from './createUnionBranchActivity';
import { createValidationScope } from './createValidationScope';
import { isOffUnionBranchIssue } from './isOffUnionBranchIssue';
import { replaceScopedUnboundValidationIssues } from './replaceScopedUnboundValidationIssues';
import { collectRoutedChanges } from './routeValidationIssues/collectRoutedChanges';
import { createIssueDestinationReader } from './routeValidationIssues/createIssueDestinationReader';
import { updateFieldNodeGlobalErrors } from './updateFieldNodeGlobalErrors';

/** Annotates the lazily created `validationErrors`; an argument-less `new Map()` would be `Map<any, any>`. */
type ValidationErrors = Map<unknown, readonly unknown[]>;

/**
 * Replace displayed validator issues across the requested subtrees in one pass.
 * @param targets - Same-root scopes being validated; unselected siblings keep their issues.
 * @param issues - Ordered whole-schema verdict retained at form level.
 * @returns Union of changed nodes; a singleton scope retains the single-target result.
 */
export const routeValidationIssues = <Self extends FieldNodeRecord<Self>>(
  targets: Iterable<Self>,
  issues: readonly ValidationIssue[],
): Set<Self> => {
  const scopes = [...targets];
  const first = scopes[0];
  if (!first) return new Set();
  const root = first.rootNode;
  const runtime = root.runtime;
  const before: ValidationErrors = runtime.validationErrors ?? new Map();
  const next = new Map<unknown, readonly unknown[]>(before);
  const isActive = createUnionBranchActivity(root);
  const findDestination = createIssueDestinationReader(root);
  let unboundGroups: Map<Self, ValidationIssue[]> | undefined;
  const inScope = createValidationScope(scopes);
  for (const node of before.keys())
    if (isTreeRecord<Self>(node, runtime) && inScope(node)) next.delete(node);
  for (let index = 0; index < issues.length; index++) {
    const issue = issues[index];
    const destination = findDestination(issue);
    if (!destination) continue;
    let { node } = destination;
    if (
      isOffUnionBranchIssue(
        issue,
        node,
        runtime.blueprint,
        isActive,
        destination.kind === VALIDATION_DESTINATION_UNBOUND ||
        destination.kind === VALIDATION_DESTINATION_MISSING_FINAL,
      )
    )
      continue;
    if (destination.kind === VALIDATION_DESTINATION_UNBOUND) {
      if (!inScope(node)) continue;
      const groups = (unboundGroups ??= new Map());
      const previous = groups.get(node);
      if (previous) previous.push(issue);
      else groups.set(node, [issue]);
      continue;
    }
    if (issue.rejectedKey) {
      while (node.__parent__ && node.__childrenByName__ === null)
        node = node.__parent__;
    }
    if (!inScope(node)) continue;
    const previous = next.get(node);
    // In-scope buckets are removed before collection; these arrays belong to this pass.
    if (isArray(previous)) previous.push(issue);
    else next.set(node, [issue]);
  }
  const changed = collectRoutedChanges<Self>(runtime, before, next, inScope);
  runtime.validationErrors = next;
  replaceScopedUnboundValidationIssues(root, unboundGroups, inScope);
  if (runtime.validationChangedNodes)
    for (const node of changed) runtime.validationChangedNodes.add(node);
  else runtime.validationChangedNodes = changed;
  if (runtime.routedValidationErrors !== issues) {
    runtime.routedValidationErrors = issues;
    runtime.hasValidationListChanged = true;
    updateFieldNodeGlobalErrors(root);
  }
  for (const node of changed) runtime.combinedErrors?.delete(node);
  return changed;
};
