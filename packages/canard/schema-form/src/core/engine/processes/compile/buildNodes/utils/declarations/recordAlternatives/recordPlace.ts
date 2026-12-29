import { DECLARATION_CONTEXT_DECLARATION } from '@/schema-form/core/engine/foundations/constants/declaration';
import {
  EVIDENCE_KEY_ALTERNATIVES,
  EVIDENCE_KEY_BRANCH,
  EVIDENCE_KEY_WITHIN,
} from '@/schema-form/core/engine/foundations/constants/declarationEvidence';

import { intersectAllowedTypes } from '../../../../../../foundations/utils/nodeIdentity/intersectAllowedTypes';
import type {
  AlternativeGroup,
  ChosenPiece,
  OpenAlternative,
  PropertyDeclaration,
} from '../../../../../../structures/blueprint';
import { ALTERNATIVE_RANKS } from '../../../constants/fragmentKeywords';
import { statesType } from './statesType';

/** An alternative while its pieces are read. */
interface Draft extends OpenAlternative {
  types?: OpenAlternative['types'];
  readonly groups: AlternativeGroup[];
  readonly pieces: ChosenPiece[];
}

/**
 * Read a declaration together with the target of its reference and its `allOf`, and record the alternatives they state.
 * @param owner - The shape, a piece that a condition chooses, or an open alternative.
 * @param pieces - By the fragment that holds them, the declarations inside the shape.
 * @param around - The open alternative that holds `owner`, when one does; it gains the chosen pieces.
 * @param isAlternative - Whether `owner` is an open alternative itself.
 * @returns What it says about types. A group that takes any value is left out, and so is one with a branch that a condition
 *   or a tag chooses: such a keyword is a choice, and its other branches are there for the validator.
 */
export function recordPlace(
  owner: PropertyDeclaration,
  pieces: ReadonlyMap<number, readonly PropertyDeclaration[]>,
  around?: Draft,
  isAlternative = false,
): OpenAlternative {
  const place: Draft = { groups: [], pieces: [], around };
  const { groups } = place;
  const within = isAlternative ? place : around;
  const parts = [owner];
  // The parts grow while they are read: a target or an `allOf` piece has parts of its own.
  for (const part of parts) {
    if (statesType(part)) place.types = intersectAllowedTypes(place.types, part.ownTypes);
    if (within)
      Object.defineProperty(part, EVIDENCE_KEY_BRANCH, { value: within });
    if (within && !isAlternative)
      Object.defineProperty(part, EVIDENCE_KEY_WITHIN, { value: within });
    const open: Record<number, OpenAlternative[]> = {};
    const choices = new Set<number>();
    for (const piece of pieces.get(part.fragmentId) ?? []) {
      // The target of a reference has the rank of its place.
      const rank = piece.order[part.order.length];
      if (ALTERNATIVE_RANKS.includes(rank) && piece.context === DECLARATION_CONTEXT_DECLARATION) {
        (open[rank] ??= []).push(recordPlace(piece, pieces, within, true));
      } else if (piece.gates.length > part.gates.length) {
        choices.add(rank);
        const { types, groups } = recordPlace(piece, pieces, within);
        within?.pieces.push({ gates: piece.gates, types, groups });
      } else parts.push(piece);
    }
    for (const rank of ALTERNATIVE_RANKS)
      if (!choices.has(rank) && open[rank]?.every(mayRestrict)) groups.push(open[rank]);
  }
  if (!isAlternative && groups.length > 0)
    Object.defineProperty(owner, EVIDENCE_KEY_ALTERNATIVES, { value: groups });
  return place;
}

/** Tell whether an alternative can leave a type out. */
const mayRestrict = ({ types, groups, pieces }: OpenAlternative): boolean =>
  types !== undefined || groups.length > 0 || pieces.length > 0;
