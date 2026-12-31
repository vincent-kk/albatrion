import { DECLARATION_ROLE_DECLARATION } from '@/schema-form/core/engine/foundations/constants/declaration';
import { cutToNode } from '@/schema-form/core/engine/foundations/utils/nodeIdentity/cutToNode';

import type { EdgeInput, Kind } from '../../../../../../../structures/contract/types/graphInput';
import {
  KIND_BITS,
  K_ARRAY,
  K_EVERY,
  K_NULL,
  K_OBJECT,
} from '../../../../../../../structures/contract/utils/kinds/kindBits';
import { listNodeKinds } from '../../../../../../../structures/contract/utils/kinds/listNodeKinds';
import type { AppliedContributions } from '../../../../../../../structures/graph/types/selection';

/** The node that stands for a field, with the kinds it is chosen by. */
interface StandingNode {
  /** The edge whose node shows the field. */
  readonly edge: EdgeInput;
  /** The kinds of a value for which this node shows. */
  readonly kinds: readonly Kind[];
}

/**
 * Find the node that stands for a field while the types that apply choose none with children: they leave several nodes open, or hide the
 * one that the deciding declaration gives.
 * @param deciding - The kinds that decide the node.
 * @param accept - The kinds that the types leave open, as a bit set.
 * @param leading - The candidate that stands for the address.
 * @param selected - The contributions that apply.
 * @param candidates - Every node of the address. One contribution can give several, of which `selected` names one.
 * @returns For a hidden one, the node of a declaration that applies and takes what the types leave open, whichever is written first; else
 *   the leading node, of which one container at most: the object where it has a place for both. Where the types leave a container and a type
 *   without children, the node of the container. Undefined where the deciding kinds stand. The value is asked later where several nodes are
 *   open (`layOutByValue`).
 */
export function findStandingNode(
  deciding: readonly Kind[],
  accept: number,
  leading: EdgeInput,
  selected: AppliedContributions['contributions'],
  candidates: readonly EdgeInput[],
): StandingNode | undefined {
  const { kinds } = leading.shape;
  const own = foldKinds(kinds) & K_CONTAINERS;
  const open = foldKinds(deciding) & K_CONTAINERS;
  if (open !== 0 && accept !== 0 && (accept & K_CONTAINERS) === 0) {
    // Null belongs to every place, and one without children shows it.
    const shown = accept === K_NULL ? K_SCALARS : accept & ~K_NULL;
    const takes = ({ shape }: EdgeInput) => (foldKinds(shape.kinds) & shown) !== 0;
    const taking =
      selected.find(
        ({ edge, input }) =>
          input.role === DECLARATION_ROLE_DECLARATION && takes(edge),
      )?.edge ??
      candidates.find((edge) => takes(edge) && isGivenBy(edge, selected));
    const place =
      taking &&
      listNodeKinds(taking.shape.kinds).find(
        (each) => (foldKinds(each) & shown) !== 0,
      );
    if (place) return { edge: taking, kinds: place };
  }
  const scalars = foldKinds(deciding) & accept & K_SCALARS;
  if (
    scalars !== 0 &&
    accept !== K_EVERY &&
    (open === K_CONTAINERS ? own === K_CONTAINERS : open !== 0)
  ) {
    const edge =
      selected.find((one) => (foldKinds(one.edge.shape.kinds) & open) !== 0)
        ?.edge ?? leading;
    return {
      edge,
      kinds: pickKinds(edge.shape.kinds, open === K_CONTAINERS ? K_OBJECT : open),
    };
  }
  if (open === 0 || (open !== K_CONTAINERS && (accept & K_CONTAINERS) !== 0))
    return undefined;
  if (own === K_CONTAINERS && open === K_CONTAINERS)
    return { edge: leading, kinds: pickKinds(kinds, K_OBJECT) };
  if (open === K_CONTAINERS)
    return own === 0
      ? undefined
      : { edge: leading, kinds: cutToNode(deciding, kinds) };
  if (own === K_CONTAINERS) return undefined;
  if (own === 0) return accept === 0 ? { edge: leading, kinds } : undefined;
  return { edge: leading, kinds: pickKinds(kinds, K_CONTAINERS) };
}

/** Tell whether a declaration that applies gives a node its kinds. */
const isGivenBy = (
  { shape: { givers }, contributions }: EdgeInput,
  selected: AppliedContributions['contributions'],
): boolean =>
  contributions.some(
    ({ id, role }) =>
      role === DECLARATION_ROLE_DECLARATION &&
      (!givers || givers.includes(id)) &&
      selected.some(({ input }) => input.id === id),
  );

/** Fold kinds into a bit set of the `K_*` constants. */
const foldKinds = (kinds: readonly Kind[]): number =>
  kinds.reduce((mask, kind) => mask | KIND_BITS[kind], 0);

/** Pick the kinds that a bit set of the `K_*` constants has. */
const pickKinds = (kinds: readonly Kind[], mask: number): readonly Kind[] =>
  kinds.filter((kind) => (KIND_BITS[kind] & mask) !== 0);

/** The kinds of a value with children. */
const K_CONTAINERS = K_OBJECT | K_ARRAY;

/** The kinds of a value without children besides null. */
const K_SCALARS = K_EVERY & ~(K_CONTAINERS | K_NULL);
