import { isDescendantPath, resolvePointer } from '@/schema-form/helpers/jsonPointer';

import type { FieldNodeRecord } from '../../../../../record';
import { replaceHeldIssues } from './rekeyHeldIssues/replaceHeldIssues';
import { type HeldIssueMoves, rewriteHeldLists } from './rekeyHeldIssues/rewriteHeldLists';

/**
 * Move the validator issues below an array after a verb, until the next validation (product
 * `publishArrayValidationMoves.ts:27-38`, `rekeyValidationIssuePaths.ts:20-64`): every routed issue whose address lies
 * strictly below the array takes the current address of its nearest changed ancestor address, or is dropped when that
 * address departed, whoever holds it or when nobody does. One pass over the routed list decides the moved issues and
 * rebuilds it; the held lists rewritten are those of the moved and departed records, and only when some moved issue is
 * held outside them, those of the array and its ancestors. Held lists without a moved issue are not copied.
 * @param runtime - The root's runtime, which holds the lists; changed lists replace the stored ones.
 * @param array - The array record the verb addressed; its address does not change.
 * @param changes - Each previous address of a moved record with its current one, and of a departed record with undefined.
 * @param inside - The moved and departed records below the array.
 * @returns The owners whose own or unbound lists changed, or undefined when no issue moved.
 */
export function rekeyHeldIssues<Self extends FieldNodeRecord<Self>>(
  runtime: Self['runtime'],
  array: Self,
  changes: ReadonlyMap<string, string | undefined>,
  inside: readonly Self[],
): HeldIssueMoves<Self> | undefined {
  const routed = runtime.routedValidationErrors;
  if (!routed) return undefined;
  const replacements = new Map<unknown, { readonly dataPath: string } | null>();
  const next = replaceHeldIssues(routed, (issue) => {
    const path = mapIssuePath(issue.dataPath, array.path, changes);
    const replacement = path === undefined ? undefined : path === null ? null : { ...issue, dataPath: path };
    if (replacement !== undefined) replacements.set(issue, replacement);
    return replacement;
  });
  if (!next) return undefined;
  const global = runtime.globalErrors ?? routed;
  runtime.globalErrors = global === routed ? next : [...global.slice(0, global.length - routed.length), ...next];
  runtime.routedValidationErrors = next;
  const moves: HeldIssueMoves<Self> = { own: new Set() };
  let found = 0;
  for (const owner of inside) found += rewriteHeldLists(runtime, owner, replacements, moves);
  for (let owner: Self | null = array; owner && found < replacements.size; owner = owner.__parent__)
    found += rewriteHeldLists(runtime, owner, replacements, moves);
  return moves;
}

/** The current address of an issue below the array: undefined when it stays, null when its item departed. */
function mapIssuePath(path: string, arrayPath: string, changes: ReadonlyMap<string, string | undefined>): string | null | undefined {
  for (let owner = path; owner !== arrayPath && isDescendantPath(owner, arrayPath); owner = resolvePointer(owner, '..')) {
    if (!changes.has(owner)) continue;
    const current = changes.get(owner);
    if (current === undefined) return null;
    const moved = current + path.slice(owner.length);
    return moved === path ? undefined : moved;
  }
  return undefined;
}
