import {
  EVIDENCE_KEY_IS_DECLARED_IN_FRAGMENT,
  EVIDENCE_KEY_IS_SHAPE_PART,
  EVIDENCE_KEY_OWN_TYPES,
  EVIDENCE_KEY_STRATEGY_VOTE,
} from '@/schema-form/core/engine/foundations/constants/declarationEvidence';

import type { PropertyDeclaration } from '../../types/node';

/**
 * Preserve hidden authored evidence when binding a declaration to another occurrence.
 * @param source - Declaration whose authored evidence is already captured.
 * @param target - Fresh binding that owns its own path and gate context.
 */
export function copyDeclarationEvidence(
  source: PropertyDeclaration,
  target: PropertyDeclaration,
): void {
  const { ownTypes, strategyVote, isDeclaredInFragment, isShapePart } = source;
  if (ownTypes !== undefined)
    Object.defineProperty(target, EVIDENCE_KEY_OWN_TYPES, { value: ownTypes });
  if (strategyVote !== undefined)
    Object.defineProperty(target, EVIDENCE_KEY_STRATEGY_VOTE, { value: strategyVote });
  if (isDeclaredInFragment)
    Object.defineProperty(target, EVIDENCE_KEY_IS_DECLARED_IN_FRAGMENT, { value: true });
  if (isShapePart)
    Object.defineProperty(target, EVIDENCE_KEY_IS_SHAPE_PART, { value: true });
}
