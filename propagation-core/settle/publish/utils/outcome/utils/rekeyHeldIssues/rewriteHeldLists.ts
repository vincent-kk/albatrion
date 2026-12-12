import type { FieldNodeRecord } from '../../../../../../record';
import { replaceHeldIssues } from './replaceHeldIssues';

/** The owners whose held lists an array verb rewrote, in the shape `queueValidationIssueMoves` announces. */
export type HeldIssueMoves<Self> = { readonly own: Set<unknown>; unbound?: Set<Self> };

/**
 * Rewrite one owner's own and unbound held lists with the moved issues (product `rekeyValidationIssuePaths.ts:46-65`
 * for one owner): a list holding a moved issue is replaced, an emptied unbound list is removed, and its combined cache
 * is dropped; a list holding none is read and kept by identity.
 * @param runtime - The root's runtime, which holds the lists.
 * @param owner - The record whose lists are rewritten.
 * @param replacements - Each moved issue with its replacement, null for a dropped one.
 * @param moves - Gains the owner for each kind of list that changed.
 * @returns How many held entries of this owner were moved issues.
 */
export function rewriteHeldLists<Self extends FieldNodeRecord<Self>>(
  runtime: Self['runtime'],
  owner: Self,
  replacements: ReadonlyMap<unknown, { readonly dataPath: string } | null>,
  moves: HeldIssueMoves<Self>,
): number {
  let found = 0;
  const replace = (issue: unknown) => {
    const replacement = replacements.get(issue);
    if (replacement !== undefined) found++;
    return replacement;
  };
  const held = runtime.validationErrors?.get(owner);
  const nextHeld = held && replaceHeldIssues(held, replace);
  if (nextHeld) {
    runtime.validationErrors!.set(owner, nextHeld);
    runtime.combinedErrors?.delete(owner);
    moves.own.add(owner);
  }
  const below = runtime.unboundValidationErrors?.get(owner);
  const nextBelow = below && replaceHeldIssues(below, replace);
  if (!nextBelow) return found;
  if (nextBelow.length) runtime.unboundValidationErrors!.set(owner, nextBelow);
  else runtime.unboundValidationErrors!.delete(owner);
  runtime.combinedUnboundErrors?.delete(owner);
  (moves.unbound ??= new Set()).add(owner);
  return found;
}
