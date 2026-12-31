import {
  EVIDENCE_KEY_ALTERNATIVES,
  EVIDENCE_KEY_BRANCH,
  EVIDENCE_KEY_IS_ALWAYS_HIDDEN,
  EVIDENCE_KEY_IS_DECLARED_IN_FRAGMENT,
  EVIDENCE_KEY_IS_SHAPE_PART,
  EVIDENCE_KEY_LAST_REFERENCE,
  EVIDENCE_KEY_OWN_TYPES,
  EVIDENCE_KEY_STRATEGY_VOTE,
  EVIDENCE_KEY_OPENS,
  EVIDENCE_KEY_WITHIN,
} from '@/schema-form/core/engine/foundations/constants/declarationEvidence';

import type { PropertyDeclaration } from '../../types/node';

/**
 * Preserve hidden authored evidence when binding a declaration to another occurrence.
 * @param source - Declaration whose authored evidence is already captured.
 * @param target - Fresh binding that owns its own path and gate context.
 * @param settings - `hasKinds` is false for a binding whose node has none of the kinds the source implies.
 */
export function copyDeclarationEvidence(
  source: PropertyDeclaration,
  target: PropertyDeclaration,
  { hasKinds = true }: { readonly hasKinds?: boolean } = {},
): void {
  const { ownTypes, alternatives, branch, lastReference, strategyVote, isAlwaysHidden, isDeclaredInFragment, isShapePart, within, opens } = source;
  if (hasKinds && ownTypes !== undefined)
    Object.defineProperty(target, EVIDENCE_KEY_OWN_TYPES, { value: ownTypes });
  if (alternatives !== undefined)
    Object.defineProperty(target, EVIDENCE_KEY_ALTERNATIVES, { value: alternatives });
  if (branch !== undefined)
    Object.defineProperty(target, EVIDENCE_KEY_BRANCH, { value: branch });
  if (within !== undefined)
    Object.defineProperty(target, EVIDENCE_KEY_WITHIN, { value: within });
  if (opens !== undefined)
    Object.defineProperty(target, EVIDENCE_KEY_OPENS, { value: opens });
  if (lastReference !== undefined)
    Object.defineProperty(target, EVIDENCE_KEY_LAST_REFERENCE, { value: lastReference });
  if (strategyVote !== undefined)
    Object.defineProperty(target, EVIDENCE_KEY_STRATEGY_VOTE, { value: strategyVote });
  if (isAlwaysHidden)
    Object.defineProperty(target, EVIDENCE_KEY_IS_ALWAYS_HIDDEN, { value: true });
  if (isDeclaredInFragment)
    Object.defineProperty(target, EVIDENCE_KEY_IS_DECLARED_IN_FRAGMENT, { value: true });
  if (isShapePart)
    Object.defineProperty(target, EVIDENCE_KEY_IS_SHAPE_PART, { value: true });
}
