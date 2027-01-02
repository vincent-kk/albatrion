import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { DECLARATION_ROLE_DECLARATION } from '@/schema-form/core/engine/foundations/constants/declaration';

import type {
  ContributionInput,
  EdgeInput,
  Kind,
} from '../../../../../../../structures/contract/types/graphInput';
import {
  KIND_BITS,
  K_NULL,
  K_SCALARS,
} from '../../../../../../../structures/contract/utils/kinds/kindBits';
import { listNodeKinds } from '../../../../../../../structures/contract/utils/kinds/listNodeKinds';
import type { AppliedContributions } from '../../../../../../../structures/graph/types/selection';
import { readOfferedKinds } from '../../readOfferedKinds';
import type { StandingNode } from './findStandingNode';
import { foldKinds } from './foldKinds';

/**
 * Find the place of a field without children, for types that take no container. Null belongs to every place, so null alone asks for one
 * that a declaration gives a type with an input.
 * @param accept - The kinds that the types leave open, as a bit set without a container.
 * @param leading - The candidate that stands for the address.
 * @param selected - The contributions that apply.
 * @param candidates - Every node of the address. One contribution can give several, of which `selected` names one.
 * @param hasPlace - Tells whether the address has a place for these kinds. The form itself has one node whatever its declarations give, and
 *   a place for each of their kinds.
 * @returns The place, given by a declaration that applies; undefined where none gives one.
 */
export function findChildlessPlace(
  accept: number,
  leading: EdgeInput,
  selected: AppliedContributions['contributions'],
  candidates: readonly EdgeInput[],
  hasPlace: (kinds: readonly Kind[]) => boolean,
): StandingNode | undefined {
  const shown = accept === K_NULL ? K_SCALARS : accept & K_SCALARS;
  const pick = (kinds: readonly Kind[]) =>
    kinds.filter((kind) => (KIND_BITS[kind] & shown) !== 0);
  const givers = selected
    .map(({ input }) => {
      const given = readGivenKinds(input);
      return { id: input.id, kinds: pick(given), place: given.filter((kind) => (KIND_BITS[kind] & K_SCALARS) !== 0) };
    })
    .filter(({ kinds }) => kinds.length > 0);
  const takes = ({ shape, contributions }: EdgeInput) =>
    givers.some(
      (giver) =>
        contributions.some(({ id }) => id === giver.id) &&
        (foldKinds(shape.kinds) & foldKinds(giver.kinds)) !== 0,
    );
  const edge =
    selected.find(
      (one) =>
        one.input.role === DECLARATION_ROLE_DECLARATION && takes(one.edge),
    )?.edge ?? candidates.find(takes);
  const place =
    edge &&
    listNodeKinds(edge.shape.kinds).find(
      (kinds) => pick(kinds).length > 0 && hasPlace(kinds),
    );
  const isGiven = (kinds: readonly Kind[]) => {
    const scalars = foldKinds(kinds) & K_SCALARS;
    return givers.some((giver) => foldKinds(giver.place) === scalars);
  };
  if (place && isGiven(place)) return { edge, kinds: place };
  // A node can have kinds of pieces that are off as well. The place is the one of a declaration that applies, which has one for all of its
  // kinds without children, also while another type leaves only some of them.
  const given = givers.find((giver) => hasPlace(giver.place));
  if (!given) return place && { edge: edge!, kinds: place };
  const holds = (one: EdgeInput) => takes(one) && given.place.every((kind) => one.shape.kinds.includes(kind));
  return { edge: candidates.find(holds) ?? edge ?? leading, kinds: given.place };
}

/** Read the kinds that a declaration gives; those of its alternatives where it has none itself. */
const readGivenKinds = (input: ContributionInput): readonly Kind[] =>
  input.kinds?.names ?? readOfferedKinds(input) ?? EMPTY_ARRAY;
