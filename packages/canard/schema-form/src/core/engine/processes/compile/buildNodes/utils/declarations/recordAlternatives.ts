import { EVIDENCE_KEY_ALTERNATIVES } from '@/schema-form/core/engine/foundations/constants/declarationEvidence';

import type { PropertyDeclaration } from '../../../../../structures/blueprint';
import type { AnalysisContext } from '../../../types/analysis';
import { offerTypes } from './recordAlternatives/offerTypes';
import { statesType } from './recordAlternatives/statesType';

/** Annotates the map; an argument-less `new Map()` would be `Map<any, any>`. */
type Pieces = Map<number, PropertyDeclaration[]>;

/**
 * Record the types that a shape offers with its own alternatives, where it states no `type` itself. They are the types the
 * shape has alone (`inferAllowedTypes`): what a condition chooses is no alternative, and decides instead while it applies.
 * @param context - The fragments, which tell what holds a piece.
 * @param declarations - The shape and, after it, everything collected for it; the evidence is written on them.
 */
export function recordAlternatives(
  { fragments }: Pick<AnalysisContext, 'fragments'>,
  [shape, ...inner]: readonly PropertyDeclaration[],
): void {
  const chosen: PropertyDeclaration[] = [];
  const pieces: Pieces = new Map();
  for (const declaration of inner) {
    if (declaration.gates.length > shape.gates.length) {
      if (statesType(declaration)) chosen.push(declaration);
      continue;
    }
    const holder = fragments[declaration.fragmentId].parentId!;
    const siblings = pieces.get(holder);
    if (siblings) siblings.push(declaration);
    else pieces.set(holder, [declaration]);
  }
  const types = offerTypes(shape, pieces);
  if (!types?.isOffered) return;
  const evidence = { value: Object.freeze([...types.names]) };
  for (const declaration of [shape, ...chosen])
    Object.defineProperty(declaration, EVIDENCE_KEY_ALTERNATIVES, evidence);
}
