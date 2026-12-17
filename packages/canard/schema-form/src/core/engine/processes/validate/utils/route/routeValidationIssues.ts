import { primitiveArrayEqual } from '@winglet/common-utils/array';
import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { isArray } from '@winglet/common-utils/filter';

import {
  FIELD_RECORD_RUNTIME,
} from '@/schema-form/core/engine/foundations/constants/fieldRecordProperty';
import {
  VALIDATION_DESTINATION_UNBOUND,
} from '@/schema-form/core/engine/foundations/constants/validationDestination';

import type { FieldNodeRecord } from '../../../../structures/record';
import { FALSE_SCHEMA_KEYWORD } from '../../constants/schemaRouting';
import { VALIDATION_DESTINATION_MISSING_FINAL } from '../../constants/validationDestination';
import type { ValidationIssue } from '../../types/issue';
import { createUnionBranchActivity } from './createUnionBranchActivity';
import { createValidationScope } from './createValidationScope';
import { isOffUnionBranchIssue } from './isOffUnionBranchIssue';
import { replaceScopedUnboundValidationIssues } from './replaceScopedUnboundValidationIssues';
import { updateFieldNodeGlobalErrors } from './updateFieldNodeGlobalErrors';
import {
  type ValidationIssueDestination,
  walkValidationIssuePath,
} from './walkValidationIssuePath';

/** Annotates the lazily created `validationErrors`; an argument-less `new Map()` would be `Map<any, any>`. */
type ValidationErrors = Map<unknown, readonly unknown[]>;

/** Identify a record owned by this tree without an unchecked type assertion. */
const isOwnedNode = <Self extends FieldNodeRecord<Self>>(
  candidate: unknown,
  runtime: Self['runtime'],
): candidate is Self =>
  candidate !== null &&
  typeof candidate === 'object' &&
  Reflect.get(candidate, FIELD_RECORD_RUNTIME) === runtime;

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
  const nodesByPath = new Map<
    string,
    ValidationIssueDestination<Self> | null
  >();
  let falseSchemaNodesByPath: typeof nodesByPath | undefined;
  let unboundGroups: Map<Self, ValidationIssue[]> | undefined;
  const inScope = createValidationScope(scopes);
  for (const node of before.keys())
    if (isOwnedNode<Self>(node, runtime) && inScope(node)) next.delete(node);
  for (let index = 0; index < issues.length; index++) {
    const issue = issues[index];
    const path = issue.dataPath;
    const includeMissingFinalChild =
      issue.keyword === FALSE_SCHEMA_KEYWORD && issue.rejectedKey === undefined;
    const destinations = includeMissingFinalChild
      ? (falseSchemaNodesByPath ??= new Map())
      : nodesByPath;
    let destination = destinations.get(path);
    if (destination === undefined) {
      destination = walkValidationIssuePath(
        root,
        path,
        includeMissingFinalChild,
      );
      destinations.set(path, destination);
    }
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
  const changed = new Set<Self>();
  const candidates = new Set(before.keys());
  for (const node of next.keys()) candidates.add(node);
  for (const node of candidates) {
    if (!isOwnedNode<Self>(node, runtime) || !inScope(node)) continue;
    const current = node;
    const oldIssues = before.get(node) ?? EMPTY_ARRAY;
    const newIssues = next.get(node) ?? EMPTY_ARRAY;
    if (primitiveArrayEqual(oldIssues, newIssues)) {
      if (newIssues.length) next.set(node, oldIssues);
    } else changed.add(current);
  }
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
