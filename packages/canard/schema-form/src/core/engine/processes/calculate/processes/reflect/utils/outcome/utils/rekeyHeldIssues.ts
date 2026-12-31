import type { FieldNodeRecord } from '../../../../../../../structures/record';
import { type ReplacedIssueLists, isValidationIssue } from '../../../../../../validate';
import { replaceHeldIssues } from './rekeyHeldIssues/replaceHeldIssues';
import { replaceListedIssues } from './rekeyHeldIssues/replaceListedIssues';

/** What changed when the validator issues of moved places took their new addresses. */
export interface RekeyedIssues<Self> extends ReplacedIssueLists<Self> {
  /** Whether the list of the form changed too: the latest verdict need not tell of what an earlier one left at a field. */
  readonly isGlobal: boolean;
}

/**
 * Move everything the form keeps of its verdicts to the places where the data is now: the latest verdict, the issues in effect, the
 * places that validations covered and the lists the nodes show. An issue at a place that is gone is dropped. A list without a moved
 * issue is not copied, and an issue that two lists hold stays one.
 * @param root - The form root.
 * @param movePath - Gives the address of a place now, or null when it is gone.
 * @returns What changed, or undefined when no issue moved.
 */
export function rekeyHeldIssues<Self extends FieldNodeRecord<Self>>(
  root: Self,
  movePath: (path: string) => string | null,
): RekeyedIssues<Self> | undefined {
  const { runtime } = root;
  if (runtime.validatedPaths)
    runtime.validatedPaths = new Set([...runtime.validatedPaths].flatMap((path) => movePath(path) ?? []));
  const replacements = new Map<unknown, { readonly dataPath: string } | null>();
  const replace = (issue: { readonly dataPath: string }) => {
    const known = replacements.get(issue);
    if (known !== undefined) return known;
    const path = movePath(issue.dataPath);
    if (path === issue.dataPath) return undefined;
    const replacement = path === null ? null : { ...issue, dataPath: path };
    replacements.set(issue, replacement);
    return replacement;
  };
  const { routedValidationErrors: routed, effectiveValidationErrors: effective } = runtime;
  const next = routed && replaceHeldIssues(routed, replace);
  if (next) {
    const global = runtime.globalErrors ?? routed;
    runtime.globalErrors = global === routed ? next : [...global.slice(0, global.length - routed.length), ...next];
    runtime.routedValidationErrors = next;
  }
  const nextEffective = effective && replaceHeldIssues(effective, replace);
  if (nextEffective) runtime.effectiveValidationErrors = nextEffective;
  const own = replaceListedIssues(runtime.validationErrors, (issue) =>
    isValidationIssue(issue) ? replace(issue) : undefined,
  );
  const unbound = replaceListedIssues(runtime.unboundValidationErrors, replace);
  return replacements.size ? { own, unbound, isGlobal: next !== undefined } : undefined;
}
