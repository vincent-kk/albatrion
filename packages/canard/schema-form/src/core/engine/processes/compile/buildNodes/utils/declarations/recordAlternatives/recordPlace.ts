import { DECLARATION_CONTEXT_DECLARATION } from '@/schema-form/core/engine/foundations/constants/declaration';
import {
  EVIDENCE_KEY_ALTERNATIVES,
  EVIDENCE_KEY_WITHIN,
} from '@/schema-form/core/engine/foundations/constants/declarationEvidence';

import { intersectAllowedTypes } from '../../../../../../foundations/utils/nodeIdentity/intersectAllowedTypes';
import type {
  AlternativeGroup,
  OpenAlternative,
  PropertyDeclaration,
} from '../../../../../../structures/blueprint';
import { ALTERNATIVE_RANKS } from '../../../constants/fragmentKeywords';
import { addsCondition } from '../../gates/addsCondition';
import { refersBack } from './refersBack';
import { statesType } from './statesType';

/** An alternative while its pieces are read. */
type Draft = { -readonly [Key in keyof OpenAlternative]: OpenAlternative[Key] };

/**
 * Read a declaration together with the target of its reference and its `allOf`, and record the alternatives they state.
 * @param owner - The shape, a piece that a condition chooses, or an open alternative.
 * @param pieces - By the fragment that holds them, the declarations inside the shape.
 * @param around - The open alternative that holds a chosen `owner`, or `'alternative'` when `owner` is one itself.
 * @returns What it says about types. A group that takes any value is left out, and so is one with a branch that a condition
 *   or a tag chooses: such a keyword is a choice, and its other branches are there for the validator.
 */
export function recordPlace(
  owner: PropertyDeclaration,
  pieces: ReadonlyMap<number, readonly PropertyDeclaration[]>,
  around: OpenAlternative | 'alternative' | undefined,
): OpenAlternative {
  const groups: AlternativeGroup[] = [];
  const place: Draft = { groups, hasPieces: false };
  const within = around === 'alternative' ? place : around;
  const parts = [owner];
  // The parts grow while they are read: a target or an `allOf` piece has parts of its own.
  for (const part of parts) {
    if (statesType(part)) place.types = intersectAllowedTypes(place.types, part.ownTypes);
    if (within && within !== place)
      Object.defineProperty(part, EVIDENCE_KEY_WITHIN, { value: within });
    const open: Record<number, OpenAlternative[]> = {};
    const choices = new Set<number>();
    for (const piece of pieces.get(part.fragmentId) ?? []) {
      // The target of a reference has the rank of its place.
      const rank = piece.order[part.order.length];
      if (ALTERNATIVE_RANKS.includes(rank) && piece.context === DECLARATION_CONTEXT_DECLARATION) {
        if (!refersBack(piece, pieces))
          (open[rank] ??= []).push(recordPlace(piece, pieces, 'alternative'));
      } else if (addsCondition(piece.gates, part.gates)) {
        choices.add(rank);
        recordPlace(piece, pieces, within);
        if (within === place) place.hasPieces = true;
      } else parts.push(piece);
    }
    for (const rank of ALTERNATIVE_RANKS)
      if (!choices.has(rank) && open[rank]?.every(mayRestrict)) groups.push(open[rank]);
  }
  if (around !== 'alternative' && groups.length > 0)
    Object.defineProperty(owner, EVIDENCE_KEY_ALTERNATIVES, { value: groups });
  return place;
}

/** Tell whether an alternative can leave a type out. */
const mayRestrict = ({ types, groups, hasPieces }: OpenAlternative): boolean =>
  types !== undefined || groups.length > 0 || hasPieces;
