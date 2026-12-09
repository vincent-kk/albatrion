// Frozen for judge W from src/core/engine/blueprint/utils/declarations/copyDeclarationEvidence.ts at 544b08ba1.
import type { PropertyDeclaration } from '@/schema-form/core/engine/blueprint/types/node';

/**
 * Preserve hidden authored evidence when binding a declaration to another occurrence.
 * @param source - Declaration whose authored evidence is already captured.
 * @param target - Fresh binding that owns its own path and gate context.
 */
export function copyDeclarationEvidence(
  source: PropertyDeclaration,
  target: PropertyDeclaration,
): void {
  const { ownTypes, strategyVote, isDeclaredInFragment } = source;
  if (ownTypes !== undefined)
    Object.defineProperty(target, 'ownTypes', { value: ownTypes });
  if (strategyVote !== undefined)
    Object.defineProperty(target, 'strategyVote', { value: strategyVote });
  if (isDeclaredInFragment)
    Object.defineProperty(target, 'isDeclaredInFragment', { value: true });
}
