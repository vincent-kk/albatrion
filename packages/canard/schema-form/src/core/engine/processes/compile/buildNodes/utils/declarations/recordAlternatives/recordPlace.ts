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
import { implyContainer } from './implyContainer';
import { statesType } from './statesType';

/** An alternative, or a piece that a condition chooses, while its pieces are read. */
interface Draft extends OpenAlternative {
  types?: OpenAlternative['types'];
  readonly groups: AlternativeGroup[];
  readonly pieces: ChosenPiece[];
  readonly gates?: ChosenPiece['gates'];
}

/** What holds a declaration inside an open alternative. */
interface Holder {
  /** The alternative, or a piece that a condition chooses in it. */
  readonly place: Draft;
  /** The innermost open alternative. It is told of every piece that a condition chooses in it, at any depth. */
  readonly alternative: Draft;
  /** The number of conditions the alternative stands under itself. */
  readonly start: number;
}

/**
 * Read a declaration together with the target of its reference and its `allOf`, and record the alternatives they state. What
 * the structure of an alternative without a type implies goes to the declaration that states it (`implyContainer`).
 * @param owner - The shape, a piece that a condition chooses, or an open alternative.
 * @param pieces - By the fragment that holds them, the declarations inside the shape.
 * @param around - What holds `owner` inside an open alternative, when something does; the alternative gains the chosen pieces.
 * @param isAlternative - Whether `owner` is an open alternative itself.
 * @returns What it says about types. A group that takes any value is left out, and so is one with a branch that a condition
 *   or a tag chooses: such a keyword is a choice, and its other branches are there for the validator.
 */
export function recordPlace(
  owner: PropertyDeclaration,
  pieces: ReadonlyMap<number, readonly PropertyDeclaration[]>,
  around?: Holder,
  isAlternative = false,
): Draft {
  const place: Draft = {
    groups: [],
    pieces: [],
    around: around?.place,
    ...(around &&
      !isAlternative && { gates: owner.gates.slice(around.start) }),
  };
  const { groups } = place;
  const inside = isAlternative
    ? { place, alternative: place, start: owner.gates.length }
    : around && { ...around, place };
  const within = inside?.alternative;
  const parts = [owner];
  // The parts grow while they are read: a target or an `allOf` piece has parts of its own.
  for (const part of parts) {
    if (statesType(part)) place.types = intersectAllowedTypes(place.types, part.ownTypes);
    if (inside)
      Object.defineProperty(part, EVIDENCE_KEY_BRANCH, { value: place });
    if (within && !isAlternative)
      Object.defineProperty(part, EVIDENCE_KEY_WITHIN, { value: within });
    const open: Record<number, OpenAlternative[]> = {};
    const untyped: PropertyDeclaration[] = [];
    const choices = new Set<number>();
    for (const piece of pieces.get(part.fragmentId) ?? []) {
      // The target of a reference has the rank of its place.
      const rank = piece.order[part.order.length];
      if (ALTERNATIVE_RANKS.includes(rank) && piece.context === DECLARATION_CONTEXT_DECLARATION) {
        const branch = recordPlace(piece, pieces, inside, true);
        (open[rank] ??= []).push(branch);
        if (branch.types === undefined) untyped.push(piece);
      } else if (piece.gates.length > part.gates.length) {
        choices.add(rank);
        const chosen = recordPlace(piece, pieces, inside);
        if (isChosenPiece(chosen)) within?.pieces.push(chosen);
      } else parts.push(piece);
    }
    for (const rank of ALTERNATIVE_RANKS)
      if (!choices.has(rank) && open[rank]?.every(mayRestrict)) groups.push(open[rank]);
    implyContainer(part, untyped);
  }
  if (isAlternative && place.types === undefined) implyContainer(owner, parts);
  if (!isAlternative && groups.length > 0)
    Object.defineProperty(owner, EVIDENCE_KEY_ALTERNATIVES, { value: groups });
  return place;
}

/** Tell whether an alternative can leave a type out. */
const mayRestrict = ({ types, groups, pieces }: OpenAlternative): boolean =>
  types !== undefined || groups.length > 0 || pieces.length > 0;

/** Tell a piece of an open alternative from an alternative itself and from the shape. */
const isChosenPiece = (place: OpenAlternative): place is ChosenPiece =>
  'gates' in place;
