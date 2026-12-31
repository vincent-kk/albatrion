import { isTreeRecord } from '../../../../structures/record';
import type { FieldNodeRecord } from '../../../../structures/record';
import type { ValidationIssue } from '../../types/issue';
import { collectShownIssues } from '../verdict/collectShownIssues';
import { createVerdictPlace } from '../verdict/createVerdictPlace';
import { judgePlaces } from '../verdict/judgePlaces';
import { publishLatestIssues } from '../verdict/publishLatestIssues';
import { createValidationScope } from './createValidationScope';
import { listValidationScopes } from './listValidationScopes';
import { replaceScopedUnboundValidationIssues } from './replaceScopedUnboundValidationIssues';
import { collectRoutedChanges } from './routeValidationIssues/collectRoutedChanges';
import { listAncestors } from './routeValidationIssues/listAncestors';
import { listAskedAddresses } from './routeValidationIssues/listAskedAddresses';

/** Annotates the lazily created `validationErrors`; an argument-less `new Map()` would be `Map<any, any>`. */
type ValidationErrors = Map<unknown, readonly unknown[]>;

/**
 * Take a verdict: show its issues across the requested subtrees in one pass, and keep it for the form and for the changes of its shape
 * until the next validation (`refreshShownIssues`).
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
  const verdict = (runtime.verdict ??= {
    root: createVerdictPlace(),
    effectiveIssues: [],
    latestIssues: [],
  });
  judgePlaces(verdict, listAskedAddresses(scopes), issues);
  const { ownIssues, unboundIssues, judgedNodes } = collectShownIssues(root, verdict);
  const inScope = createValidationScope(scopes);
  const ancestors = listAncestors(scopes);
  // A node above shows the keys that are refused in a value edited as one, so its verdict on that place is new as well.
  const isAnswered = (node: Self): boolean =>
    inScope(node) || (ancestors.has(node) && judgedNodes.has(node));
  const before: ValidationErrors = runtime.validationErrors ?? new Map();
  const next = new Map<unknown, readonly unknown[]>(before);
  for (const node of before.keys())
    if (isTreeRecord<Self>(node, runtime) && isAnswered(node))
      next.delete(node);
  for (const [node, list] of ownIssues)
    if (isAnswered(node))
      next.set(
        node,
        list.map(({ shownIssue }) => shownIssue),
      );
  const changed = collectRoutedChanges<Self>(runtime, before, next, isAnswered);
  runtime.validationErrors = next;
  replaceScopedUnboundValidationIssues(root, unboundIssues, inScope);
  if (runtime.validationChangedNodes)
    for (const node of changed) runtime.validationChangedNodes.add(node);
  else runtime.validationChangedNodes = changed;
  for (const node of changed) runtime.combinedErrors?.delete(node);
  if (publishLatestIssues(root, verdict, issues))
    runtime.hasValidationListChanged = true;
  return changed;
};
