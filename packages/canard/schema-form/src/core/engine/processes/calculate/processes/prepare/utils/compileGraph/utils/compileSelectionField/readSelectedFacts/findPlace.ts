import type { EdgeInput, Kind } from '../../../../../../../structures/contract/types/graphInput';
import { K_CONTAINERS, K_NULL } from '../../../../../../../structures/contract/utils/kinds/kindBits';
import { listNodeKinds } from '../../../../../../../structures/contract/utils/kinds/listNodeKinds';
import type { AppliedContributions } from '../../../../../../../structures/graph/types/selection';
import { findChildlessPlace } from './findChildlessPlace';
import { type StandingNode, findStandingNode } from './findStandingNode';
import { foldKinds } from './foldKinds';

/** What asks for a place at an address. */
interface PlaceRequest {
  /** The kinds that decide the node. */
  readonly deciding: readonly Kind[];
  /** The kinds that the types leave open, as a bit set. */
  readonly openKinds: number;
  /** The containers that the nodes of the address have, as a bit set. */
  readonly containers: number;
  /** The candidate that stands for the address. */
  readonly leads: EdgeInput;
  /** The contributions that choose. */
  readonly selected: AppliedContributions['contributions'];
  /** Every node of the address. */
  readonly candidates: readonly EdgeInput[];
}

/**
 * Find the place that shows a field where the deciding kinds alone do not tell it. A field that a declaration admits always has a node, so
 * where the address lacks the place that is asked for, the first place of a kind that the field takes stands for it, else the first one
 * there is.
 * @param request - What asks.
 * @param hasPlace - Tells whether the address has a place for these kinds.
 * @returns The place, or undefined where the deciding kinds have one and nothing else is asked for.
 */
export function findPlace(
  { deciding, openKinds, containers, leads, selected, candidates }: PlaceRequest,
  hasPlace: (kinds: readonly Kind[]) => boolean,
): StandingNode | undefined {
  const isDecided = hasPlace(deciding);
  // A container that no node of the address has is none that the field can show.
  const isChildless = (openKinds & containers) === 0;
  const childless =
    isChildless && (!isDecided || (foldKinds(deciding) & K_CONTAINERS) !== 0)
      ? findChildlessPlace(openKinds, leads, selected, candidates, hasPlace)
      : undefined;
  const isSole = !isDecided && !isChildless && listNodeKinds(leads.shape.kinds).length < 2;
  const asked = childless ?? (isSole ? undefined : findStandingNode(deciding, openKinds, leads, selected));
  if (asked && hasPlace(asked.kinds)) return asked;
  if (isDecided) return undefined;
  const nodes = [leads, ...candidates];
  const isOpen = (kinds: readonly Kind[]) => hasPlace(kinds) && (foldKinds(kinds) & openKinds & ~K_NULL) !== 0;
  return findFirstPlace(nodes, isOpen) ?? findFirstPlace(nodes, hasPlace);
}

/** Find the first place of some nodes that passes. */
const findFirstPlace = (nodes: readonly EdgeInput[], passes: (kinds: readonly Kind[]) => boolean): StandingNode | undefined => {
  for (const edge of nodes) {
    const { staticKinds, kinds: all } = edge.shape;
    const places = listNodeKinds(all);
    const kinds = (staticKinds ? [staticKinds, ...places] : places).find(passes);
    if (kinds) return { edge, kinds };
  }
  return undefined;
};
