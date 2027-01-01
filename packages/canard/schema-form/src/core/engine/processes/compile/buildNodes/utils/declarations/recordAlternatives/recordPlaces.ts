import { DECLARATION_CONTEXT_DECLARATION } from '@/schema-form/core/engine/foundations/constants/declaration';
import {
  EVIDENCE_KEY_ALTERNATIVES,
  EVIDENCE_KEY_OPENS,
  EVIDENCE_KEY_WITHIN,
} from '@/schema-form/core/engine/foundations/constants/declarationEvidence';

import { intersectAllowedTypes } from '../../../../../../foundations/utils/nodeIdentity/intersectAllowedTypes';
import type {
  AlternativeGroup,
  ChosenPiece,
  FragmentWay,
  OpenAlternative,
  PropertyDeclaration,
} from '../../../../../../structures/blueprint';
import { ALTERNATIVE_RANKS } from '../../../../../../foundations/constants/alternativeRanks';
import { implyContainer } from './implyContainer';
import { statesType } from './statesType';

/** A declaration one way of which leads to another one. */
export interface Piece {
  /** The declaration the way starts at. */
  readonly declaration: PropertyDeclaration;
  /** The way to the other one. */
  readonly way: FragmentWay;
}

/** An alternative while its pieces are read. */
type Draft = Omit<{ -readonly [Key in keyof OpenAlternative]: OpenAlternative[Key] }, 'groups' | 'pieces'> & {
  readonly groups: AlternativeGroup[];
  readonly pieces: ChosenPiece[];
};

/** What declarations of an address say about types together with the target of their reference and their `allOf`. */
export interface RecordedPlaces {
  /** The open alternatives that can leave a type out. */
  readonly opens: ReadonlyMap<PropertyDeclaration, OpenAlternative>;
  /** The shapes and the pieces that a condition chooses. */
  readonly chosen: ReadonlyMap<PropertyDeclaration, OpenAlternative>;
}

/** The open alternatives around a declaration, one for each way that differs in it; undefined where none is. */
type Surroundings = Map<PropertyDeclaration, Set<OpenAlternative | undefined>>;

/** What a declaration says about types in each of the alternatives around it. */
type PlacesByAround = Map<OpenAlternative | undefined, OpenAlternative>;

/**
 * Read every declaration of the field together with the target of its reference and its `allOf`, and record the alternatives they
 * state on it and on the pieces that a condition chooses. Each alternative is read once, whatever leads to it.
 * @param shapes - The declarations of the field.
 * @param pieces - By the fragment that holds them, the declarations of the address.
 * @returns What the open alternatives and the chosen pieces say about types.
 */
export function recordPlaces(
  shapes: readonly PropertyDeclaration[],
  pieces: ReadonlyMap<number, readonly Piece[]>,
): RecordedPlaces {
  const known = new Map<PropertyDeclaration, OpenAlternative>();
  const chosen = new Map<PropertyDeclaration, PlacesByAround>();
  const surroundings: Surroundings = new Map();
  const readAlternative = (piece: PropertyDeclaration): OpenAlternative => {
    const met = known.get(piece);
    if (met) return met;
    const place: Draft = { groups: [], pieces: [] };
    known.set(piece, place);
    readParts(piece, place, place);
    // Only a piece that a condition chooses asks which alternative it lies in.
    if (place.pieces.length > 0)
      Object.defineProperty(piece, EVIDENCE_KEY_OPENS, { value: place });
    return place;
  };
  /** Read a shape, or a piece that a condition chooses, with the open alternative around it. */
  const readOwner = (
    owner: PropertyDeclaration,
    around: OpenAlternative | undefined,
  ): OpenAlternative => {
    const places: PlacesByAround = chosen.get(owner) ?? new Map();
    chosen.set(owner, places);
    const met = places.get(around);
    if (met) return met;
    const place: Draft = { groups: [], pieces: [] };
    places.set(around, place);
    readParts(owner, place, around);
    if (place.groups.length > 0 && !owner.alternatives)
      Object.defineProperty(owner, EVIDENCE_KEY_ALTERNATIVES, {
        value: place.groups,
      });
    return place;
  };
  /**
   * Add to a place what its declaration says about types. A group that takes any value is left out, and so is one with a branch
   * that a condition or a tag chooses: such a keyword is a choice, and its other branches are there for the validator. What the
   * structure of an alternative without a type implies goes to the declaration that states it (`implyContainer`).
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
      if (around !== place) {
        const noted = surroundings.get(part) ?? new Set();
        surroundings.set(part, noted.add(around));
      }
      const open: Record<number, OpenAlternative[]> = {};
      const untyped: PropertyDeclaration[] = [];
      const choices = new Set<number>();
      for (const { declaration, way } of pieces.get(part.fragmentId) ?? []) {
        const rank = way.place?.[0] ?? 0;
        if (
          ALTERNATIVE_RANKS.includes(rank) &&
          declaration.context === DECLARATION_CONTEXT_DECLARATION
        ) {
          const branch = readAlternative(declaration);
          (open[rank] ??= []).push(branch);
          if (branch.types === undefined) untyped.push(declaration);
        } else if (way.gates.length > 0) {
          choices.add(rank);
          place.pieces.push({
            gates: way.gates,
            place: readOwner(declaration, around),
          });
        } else parts.add(declaration);
      }
      for (const rank of ALTERNATIVE_RANKS)
        if (!choices.has(rank) && open[rank]?.every(mayRestrict)) place.groups.push(open[rank]);
      implyContainer(part, untyped);
    }
    if (around === place && place.types === undefined)
      implyContainer(owner, [...parts]);
  };
  for (const shape of shapes) readOwner(shape, undefined);
  for (const [declaration, around] of surroundings) {
    const within = [...around];
    if (within.some((each) => each !== undefined))
      Object.defineProperty(declaration, EVIDENCE_KEY_WITHIN, { value: within });
  }
  return {
    opens: new Map([...known].filter(([, place]) => mayRestrict(place))),
    // The alternative around a piece takes no part in what the piece says itself.
    chosen: new Map(
      [...chosen].map(([piece, places]) => [piece, [...places.values()][0]]),
    ),
  };
}

/** Tell whether an alternative can leave a type out. */
const mayRestrict = ({ types, groups, pieces }: OpenAlternative): boolean =>
  types !== undefined || groups.length > 0 || pieces.length > 0;
