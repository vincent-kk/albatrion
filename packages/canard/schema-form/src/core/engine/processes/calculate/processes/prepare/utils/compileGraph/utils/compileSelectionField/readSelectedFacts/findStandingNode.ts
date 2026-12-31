import { SCHEMA_TYPE_NULL } from '@/schema-form/constants/jsonSchemaTypes';
import { DECLARATION_ROLE_DECLARATION } from '@/schema-form/core/engine/foundations/constants/declaration';
import { cutToContainer } from '@/schema-form/core/engine/foundations/utils/nodeIdentity/cutToContainer';

import type { EdgeInput, Kind } from '../../../../../../../structures/contract/types/graphInput';
import {
  KIND_BITS,
  K_ARRAY,
  K_EVERY,
  K_NULL,
  K_OBJECT,
} from '../../../../../../../structures/contract/utils/kinds/kindBits';
import type { AppliedContributions } from '../../../../../../../structures/graph/types/selection';

/** The node that stands for a field, with the kinds it is chosen by. */
interface StandingNode {
  readonly edge: EdgeInput;
  readonly kinds: readonly Kind[];
}

/**
 * Find the node that stands for a field while the types that apply choose none with children: they leave the object and the list both
 * open, or hide the one that the deciding declaration gives.
 * @param deciding - The kinds that decide the node.
 * @param accept - The kinds that the types leave open, as a bit set.
 * @param leading - The candidate that stands for the address.
 * @param selected - The contributions that apply.
 * @returns For a hidden one, the node of a declaration that applies and takes what the types leave open, whichever is written first; else
 *   the leading node, of which one container at most. Where open alternatives leave a container and a type without children, the node of the
 *   container. Undefined where the deciding kinds stand. The value is asked later where several nodes are open (`layOutByValue`).
 */
export function findStandingNode(
  deciding: readonly Kind[],
  accept: number,
  leading: EdgeInput,
  selected: AppliedContributions['contributions'],
): StandingNode | undefined {
  const open = foldKinds(deciding) & K_CONTAINERS;
  const scalars = foldKinds(deciding) & accept & ~(K_NULL | K_CONTAINERS);
  if (open !== 0 && open !== K_CONTAINERS && scalars !== 0 && accept !== K_EVERY) {
    const { edge } = selected.find((one) => (foldKinds(one.edge.shape.kinds) & open) !== 0) ?? { edge: leading };
    return { edge, kinds: edge.shape.kinds.filter((kind) => (KIND_BITS[kind] & open) !== 0) };
  }
  if (open === 0 || (open !== K_CONTAINERS && (accept & K_CONTAINERS) !== 0)) return undefined;
  const { kinds } = leading.shape;
  const own = foldKinds(kinds) & K_CONTAINERS;
  if (open === K_CONTAINERS)
    return own === 0 ? undefined : { edge: leading, kinds: cutToContainer(deciding, kinds) };
  const taking = selected.find(
    ({ edge, input }) =>
      input.role === DECLARATION_ROLE_DECLARATION &&
      (foldKinds(edge.shape.kinds) & accept & ~K_NULL) !== 0,
  )?.edge;
  if (taking) return { edge: taking, kinds: taking.shape.kinds.filter((kind) => kind !== SCHEMA_TYPE_NULL) };
  if (own === K_CONTAINERS) return undefined;
  if (own === 0) return accept === 0 ? { edge: leading, kinds } : undefined;
  return { edge: leading, kinds: kinds.filter((kind) => (KIND_BITS[kind] & K_CONTAINERS) !== 0) };
}

/** Fold kinds into a bit set of the `K_*` constants. */
const foldKinds = (kinds: readonly Kind[]): number =>
  kinds.reduce((mask, kind) => mask | KIND_BITS[kind], 0);

const K_CONTAINERS = K_OBJECT | K_ARRAY;
