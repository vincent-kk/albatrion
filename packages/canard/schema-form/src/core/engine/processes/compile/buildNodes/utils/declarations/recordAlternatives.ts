import type { PropertyDeclaration } from '../../../../../structures/blueprint';
import type { AnalysisContext } from '../../../types/analysis';
import { recordPlace } from './recordAlternatives/recordPlace';

/** Annotates the map; an argument-less `new Map()` would be `Map<any, any>`. */
type Pieces = Map<number, PropertyDeclaration[]>;

/**
 * Record the open alternatives that a shape and the pieces in it state, for the types of the field. A leaf keeps no open
 * alternative among its declarations, because it gives no settings.
 * @param context - The fragments, which tell what holds a piece.
 * @param declarations - The shape and, after it, everything collected for it; the evidence is written on them.
 */
export function recordAlternatives(
  { fragments }: Pick<AnalysisContext, 'fragments'>,
  [shape, ...inner]: readonly PropertyDeclaration[],
): void {
  const pieces: Pieces = new Map();
  for (const declaration of inner) {
    for (const { holderId } of fragments[declaration.fragmentId].ways) {
      const siblings = pieces.get(holderId);
      if (siblings) siblings.push(declaration);
      else pieces.set(holderId, [declaration]);
    }
  }
  recordPlace(shape, pieces, undefined);
}
