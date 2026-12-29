import { DECLARATION_CONTEXT_DECLARATION } from '@/schema-form/core/engine/foundations/constants/declaration';
import {
  EVIDENCE_KEY_ALTERNATIVES,
  EVIDENCE_KEY_OPENS,
  EVIDENCE_KEY_WITHIN,
} from '@/schema-form/core/engine/foundations/constants/declarationEvidence';

import { intersectAllowedTypes } from '../../../../../../foundations/utils/nodeIdentity/intersectAllowedTypes';
import type {
  AlternativeGroup,
  FragmentWay,
  OpenAlternative,
  PropertyDeclaration,
} from '../../../../../../structures/blueprint';
import { ALTERNATIVE_RANKS } from '../../../constants/fragmentKeywords';
import { statesType } from './statesType';

/** A declaration one way of which leads to another one. */
export interface Piece {
  readonly declaration: PropertyDeclaration;
  readonly way: FragmentWay;
}

/** An alternative while its pieces are read. */
type Draft = Omit<{ -readonly [Key in keyof OpenAlternative]: OpenAlternative[Key] }, 'groups'> & {
  readonly groups: AlternativeGroup[];
};

/** The open alternatives around a declaration, one for each way that differs in it; undefined where none is. */
type Surroundings = Map<PropertyDeclaration, Set<OpenAlternative | undefined>>;

/**
 * Read every declaration of the field together with the target of its reference and its `allOf`, and record the alternatives they
 * state on it and on the pieces that a condition chooses. Each alternative is read once, whatever leads to it.
 * @param shapes - The declarations of the field.
 * @param pieces - By the fragment that holds them, the declarations of the address.
 */
export function recordPlaces(
  shapes: readonly PropertyDeclaration[],
  pieces: ReadonlyMap<number, readonly Piece[]>,
): void {
  const known = new Map<PropertyDeclaration, OpenAlternative>();
  const chosen: Surroundings = new Map();
  const surroundings: Surroundings = new Map();
  const note = (
    at: Surroundings,
    declaration: PropertyDeclaration,
    around: OpenAlternative | undefined,
  ): boolean => {
    const noted = at.get(declaration) ?? new Set();
    at.set(declaration, noted);
    return !noted.has(around) && !!noted.add(around);
  };
  const readAlternative = (piece: PropertyDeclaration): OpenAlternative => {
    const met = known.get(piece);
    if (met) return met;
    const place: Draft = { groups: [], hasPieces: false };
    known.set(piece, place);
    readParts(piece, place, place);
    // Only a piece that a condition chooses asks which alternative it lies in.
    if (place.hasPieces)
      Object.defineProperty(piece, EVIDENCE_KEY_OPENS, { value: place });
    return place;
  };
  /** Read a shape, or a piece that a condition chooses, with the open alternative around it. */
  const readOwner = (
    owner: PropertyDeclaration,
    around: OpenAlternative | undefined,
  ): void => {
    if (!note(chosen, owner, around)) return;
    const place: Draft = { groups: [], hasPieces: false };
    readParts(owner, place, around);
    if (place.groups.length > 0 && !owner.alternatives)
      Object.defineProperty(owner, EVIDENCE_KEY_ALTERNATIVES, {
        value: place.groups,
      });
  };
  /**
   * Add to a place what its declaration says about types. A group that takes any value is left out, and so is one with a branch
   * that a condition or a tag chooses: such a keyword is a choice, and its other branches are there for the validator.
   */
  const readParts = (
    owner: PropertyDeclaration,
    place: Draft,
    around: OpenAlternative | undefined,
  ): void => {
    const parts = new Set([owner]);
    // The parts grow while they are read: a target or an `allOf` piece has parts of its own.
    for (const part of parts) {
      if (statesType(part)) place.types = intersectAllowedTypes(place.types, part.ownTypes);
      if (around !== place) note(surroundings, part, around);
      const open: Record<number, OpenAlternative[]> = {};
      const choices = new Set<number>();
      for (const { declaration, way } of pieces.get(part.fragmentId) ?? []) {
        const rank = way.place?.[0] ?? 0;
        if (
          ALTERNATIVE_RANKS.includes(rank) &&
          declaration.context === DECLARATION_CONTEXT_DECLARATION
        ) {
          (open[rank] ??= []).push(readAlternative(declaration));
        } else if (way.gates.length > 0) {
          choices.add(rank);
          readOwner(declaration, around);
          if (around === place) place.hasPieces = true;
        } else parts.add(declaration);
      }
      for (const rank of ALTERNATIVE_RANKS)
        if (!choices.has(rank) && open[rank]?.every(mayRestrict)) place.groups.push(open[rank]);
    }
  };
  for (const shape of shapes) readOwner(shape, undefined);
  for (const [declaration, around] of surroundings) {
    const within = [...around];
    if (within.some((each) => each !== undefined))
      Object.defineProperty(declaration, EVIDENCE_KEY_WITHIN, { value: within });
  }
}

/** Tell whether an alternative can leave a type out. */
const mayRestrict = ({ types, groups, hasPieces }: OpenAlternative): boolean =>
  types !== undefined || groups.length > 0 || hasPieces;
