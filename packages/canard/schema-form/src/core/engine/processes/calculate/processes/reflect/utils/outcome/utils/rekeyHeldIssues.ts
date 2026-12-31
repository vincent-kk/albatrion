import type { FieldNodeRecord } from '../../../../../../../structures/record';
import { isValidationIssue } from '../../../../../../validate';
import { openIssueChanges } from '../../validation/openIssueChanges';
import { replaceHeldIssues } from './rekeyHeldIssues/replaceHeldIssues';
import { replaceListedIssues } from './rekeyHeldIssues/replaceListedIssues';

/** Gives the address of a place after an operation, the same one for a place that stays, or null for one whose issues end. */
export type PathMove = (path: string) => string | null;

/**
 * Move everything the form keeps of its verdicts to the places where the data is now. A list without a moved issue is not copied, an
 * issue that several lists hold stays one, and one that comes back to its place before the delivery is the same object again.
 * @param root - The form root.
 * @param movePath - Where the operation took a place of the data.
 * @param moveIssue - The same for an issue, which ends where a field came or went.
 */
export function rekeyHeldIssues<Self extends FieldNodeRecord<Self>>(root: Self, movePath: PathMove, moveIssue: PathMove): void {
  const { runtime } = root;
  const changes = openIssueChanges(runtime);
  const move = (paths: ReadonlySet<string>) => new Set([...paths].flatMap((path) => movePath(path) ?? []));
  if (runtime.validatedPaths) runtime.validatedPaths = move(runtime.validatedPaths);
  changes.reassignedPaths = move(changes.reassignedPaths);
  const moved = new Map<unknown, { readonly dataPath: string }>();
  const replace = (issue: { readonly dataPath: string }) => {
    const known = moved.get(issue);
    if (known) return known;
    const path = moveIssue(issue.dataPath);
    if (path === null) return null;
    if (path === issue.dataPath) return undefined;
    const origin = changes.origins.get(issue) ?? issue;
    const next = origin.dataPath === path ? origin : { ...issue, dataPath: path };
    moved.set(issue, next);
    if (next !== origin) changes.origins.set(next, origin);
    return next;
  };
  const { routedValidationErrors: routed, effectiveValidationErrors: effective } = runtime;
  const nextRouted = routed && replaceHeldIssues(routed, replace);
  if (nextRouted) {
    const global = runtime.globalErrors ?? routed;
    runtime.globalErrors = global === routed ? nextRouted : [...global.slice(0, global.length - routed.length), ...nextRouted];
    runtime.routedValidationErrors = nextRouted;
  }
  const nextEffective = effective && replaceHeldIssues(effective, replace);
  if (nextEffective) runtime.effectiveValidationErrors = nextEffective;
  replaceListedIssues(runtime.validationErrors, (issue) => (isValidationIssue(issue) ? replace(issue) : undefined), changes.own);
  replaceListedIssues(runtime.unboundValidationErrors, replace, changes.unbound);
}
