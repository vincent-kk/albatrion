import { SCHEMA_TYPE_ARRAY } from '@/schema-form/constants/jsonSchemaTypes';

import type { State } from '../../../../../../structures/state/types/state';
import type { LayoutProposal } from '../../../../../../structures/state/types/layoutProposal';
import type { BoundReactionRequest } from '../../../../../../structures/state/types/reactionLineage';
import { compareNumberLists } from '../../../../../../../../foundations/utils/compute/compareNumberLists';
import { readRecursiveLayoutKey } from '../../../../../../structures/state/utils/address/readRecursiveLayoutKey';
import { readTypedPath } from '../../../../../../structures/state/utils/address/readTypedPath';
import { joinReactionAncestry } from '../../../../utils/budget/joinReactionAncestry';
import { hasRegionAncestor } from '../../../../utils/instances/hasRegionAncestor';
import type { PendingLayout } from '../types/pendingLayout';
import { readArrayRequests } from './readArrayRequests';

/**
 * Read all free and charged layouts from the completed sweep (MODEL 289, 304).
 * @param state - The reached working bindings.
 * @param proposals - Calculated containers for this discovery boundary.
 * @returns Requests attached to their proposals, in prospective layout order.
 */
export function readPendingLayouts(state: State, proposals: ReadonlyMap<number, LayoutProposal>): PendingLayout[] {
  const injectionState = state.injections!;
  return [...proposals].filter(([id]) => state.live[id]).map(([id, proposal]) => {
    const owner = proposal.kind === SCHEMA_TYPE_ARRAY ? id : Math.max(0, state.parent[id]);
    const inherited = joinReactionAncestry(injectionState.ancestry.get(owner), injectionState.solveAncestry);
    const requests = proposal.kind === SCHEMA_TYPE_ARRAY
      ? readArrayRequests(state, id, proposal.value.length, inherited, proposal.authority)
      : readPropertyRequests(state, id, owner, proposal, inherited);
    return { id, proposal, inherited, requests, layout: readRecursiveLayoutKey(state, id) };
  }).sort((left, right) => compareNumberLists(left.layout, right.layout));
}

/** Build the materialization charge for one formula-supplied repeated property. */
function readPropertyRequests(state: State, id: number, owner: number, proposal: LayoutProposal, inherited: PendingLayout['inherited']): BoundReactionRequest[] {
  const region = state.template[id].propertyRegions?.get(state.local[id]);
  if (!region || !hasRegionAncestor(state, state.parent[id], region)) return [];
  const { schemaPath, kind, rank } = proposal.authority;
  return [{ owner, ownerPath: readTypedPath(state, owner), path: readTypedPath(state, id), schemaPath, kind, rank, inherited }];
}
