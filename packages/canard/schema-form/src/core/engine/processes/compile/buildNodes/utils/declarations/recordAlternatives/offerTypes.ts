import type { Optional } from '@aileron/declare';

import { unionAllowedTypes } from '../../../../../../foundations/utils/nodeIdentity/unionAllowedTypes';
import type {
  PropertyDeclaration,
  SchemaTypeName,
} from '../../../../../../structures/blueprint';
import { intersectAllowedTypes } from '../../../../utils/allowedTypes/intersectAllowedTypes';
import { ALTERNATIVE_RANKS } from '../../../constants/fragmentKeywords';
import { statesType } from './statesType';

/** The types of a shape or of one of its alternatives. */
interface OfferedTypes {
  /** The types. */
  readonly names: readonly SchemaTypeName[];
  /** Whether alternatives give them, and no written `type`. */
  readonly isOffered: boolean;
}

/**
 * Read the types that a declaration takes: those that it, the target of its reference and its `allOf` state, else for each
 * keyword the types of any of its alternatives, and of both keywords what they have in common.
 * @param declaration - The shape, or one alternative.
 * @param pieces - By the fragment that holds them, the declarations that no condition chooses.
 * @returns The types, or undefined when any value is taken.
 */
export function offerTypes(
  declaration: PropertyDeclaration,
  pieces: ReadonlyMap<number, readonly PropertyDeclaration[]>,
): OfferedTypes | undefined {
  const alternatives: Record<number, PropertyDeclaration[]> = {};
  const parts = [declaration];
  let stated: Optional<readonly SchemaTypeName[]>;
  // The parts grow while they are read: a target or an `allOf` piece has parts of its own.
  for (const part of parts) {
    if (statesType(part)) stated = intersectAllowedTypes(stated, part.ownTypes);
    for (const piece of pieces.get(part.fragmentId) ?? []) {
      // The target of a reference has the rank of its place.
      const rank = piece.order[part.order.length];
      if (!ALTERNATIVE_RANKS.includes(rank)) parts.push(piece);
      else if (!refersBack(piece, pieces)) (alternatives[rank] ??= []).push(piece);
    }
  }
  if (stated) return { names: stated, isOffered: false };
  let offered: Optional<readonly SchemaTypeName[]>;
  for (const rank of ALTERNATIVE_RANKS) {
    const types = alternatives[rank]?.map((piece) => offerTypes(piece, pieces));
    if (types?.every((one) => one !== undefined))
      offered = intersectAllowedTypes(
        offered,
        unionAllowedTypes(types.map(({ names }) => names)),
      );
  }
  return offered && { names: offered, isOffered: true };
}

/** Tell whether the reference of an alternative leads to what holds it, so that it adds nothing: its target is not collected. */
const refersBack = (
  { schema, fragmentId, order }: PropertyDeclaration,
  pieces: ReadonlyMap<number, readonly PropertyDeclaration[]>,
): boolean =>
  typeof schema === 'object' &&
  schema.$ref !== undefined &&
  !pieces.get(fragmentId)?.some((piece) => piece.order.length === order.length);
