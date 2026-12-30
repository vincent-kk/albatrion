import {
  DECLARATION_CONTEXT_DECLARATION,
  DECLARATION_ROLE_DECLARATION,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import type { PropertyDeclaration } from '../../../../../structures/blueprint';
import type { AnalysisContext } from '../../../types/analysis';
import { ALTERNATIVE_RANKS } from '../../../../../foundations/constants/alternativeRanks';
import { recordBranches } from './recordAlternatives/recordBranches';
import { recordPlaces, type Piece } from './recordAlternatives/recordPlaces';

/** Annotates the map; an argument-less `new Map()` would be `Map<any, any>`. */
type Pieces = Map<number, Piece[]>;

/**
 * Record the open alternatives that the shapes of an address and the pieces in them state, for the types of the field. A leaf keeps
 * no open alternative among its declarations, because it gives no settings.
 * @param context - The fragments, which tell what holds a piece.
 * @param declarations - The declarations of the address; the evidence is written on them.
 */
export function recordAlternatives(
  { fragments }: Pick<AnalysisContext, 'fragments'>,
  declarations: readonly PropertyDeclaration[],
): void {
  // A shape on its own has no alternatives, and neither has a field to which no open one gives a declaration.
  if (
    declarations.length < 2 ||
    !declarations.some(
      ({ context, fragmentId }) =>
        context === DECLARATION_CONTEXT_DECLARATION &&
        fragments[fragmentId].ways.some(({ place }) => ALTERNATIVE_RANKS.includes(place?.[0] ?? 0)),
    )
  )
    return;
  const pieces: Pieces = new Map();
  for (const declaration of declarations) {
    for (const way of fragments[declaration.fragmentId].ways) {
      const siblings = pieces.get(way.holderId);
      if (siblings) siblings.push({ declaration, way });
      else pieces.set(way.holderId, [{ declaration, way }]);
    }
  }
  const places = recordPlaces(
    declarations.filter(({ role }) => role === DECLARATION_ROLE_DECLARATION),
    pieces,
  );
  recordBranches(fragments, declarations, places);
}
