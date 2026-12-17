import { SCHEMA_TYPE_ARRAY } from '@/schema-form/constants/jsonSchemaTypes';

import type { Form } from '../../../../../../structures/state/types/form';
import type { LayoutProposal } from '../../../../../../structures/state/types/layoutProposal';
import type { BoundReactionRequest } from '../../../../../../structures/state/types/reactionLineage';
import { compareLayoutKeys } from '../../../../../../structures/state/utils/address/compareLayoutKeys';
import { readRecursiveLayoutKey } from '../../../../../../structures/state/utils/address/readRecursiveLayoutKey';
import { readTypedPath } from '../../../../../../structures/state/utils/address/readTypedPath';
import { joinReactionAncestry } from '../../../../utils/budget/joinReactionAncestry';
import { hasRegionAncestor } from '../../../../utils/instances/hasRegionAncestor';
import type { PendingLayout } from '../types/pendingLayout';
import { readArrayRequests } from './readArrayRequests';

/**
 * Read all free and charged layouts from the completed sweep (MODEL 289, 304).
 * @param form - The reached working bindings.
 * @param proposals - Calculated containers for this discovery boundary.
 * @returns Requests attached to their proposals, in prospective layout order.
 */
export function readPendingLayouts(form: Form, proposals: ReadonlyMap<number, LayoutProposal>): PendingLayout[] {
  const state = form.injections!;
  return [...proposals].filter(([id]) => form.live[id]).map(([id, proposal]) => {
    const owner = proposal.kind === SCHEMA_TYPE_ARRAY ? id : Math.max(0, form.parent[id]);
    const inherited = joinReactionAncestry(state.ancestry.get(owner), state.solveAncestry);
    const requests = proposal.kind === SCHEMA_TYPE_ARRAY
      ? readArrayRequests(form, id, proposal.value.length, inherited, proposal.authority)
      : readPropertyRequests(form, id, owner, proposal, inherited);
    return { id, proposal, inherited, requests, layout: readRecursiveLayoutKey(form, id) };
  }).sort((left, right) => compareLayoutKeys(left.layout, right.layout));
}

/** Build the materialization charge for one formula-supplied repeated property. */
function readPropertyRequests(form: Form, id: number, owner: number, proposal: LayoutProposal, inherited: PendingLayout['inherited']): BoundReactionRequest[] {
  const region = form.template[id].propertyRegions?.get(form.local[id]);
  if (!region || !hasRegionAncestor(form, form.parent[id], region)) return [];
  const { schemaPath, kind, rank } = proposal.authority;
  return [{ owner, ownerPath: readTypedPath(form, owner), path: readTypedPath(form, id), schemaPath, kind, rank, inherited }];
}
