import type { State } from '../../../../../../structures/state/types/state';
import type { Graph } from '../../../../../../structures/graph/types/graph';
import type { LayoutAuthority } from '../../../../../../structures/state/types/layoutProposal';
import type { ReactionAncestry, BoundReactionRequest } from '../../../../../../structures/state/types/reactionLineage';
import { readTypedPath } from '../../../../../../structures/state/utils/address/readTypedPath';
import { readItemTemplate } from '../../../../utils/instances/readItemTemplate';

/**
 * Determine the individually demanded positions of an array extent (MODEL 287, 289).
 * @param state - Working bindings from before this layer.
 * @param id - The enclosing array.
 * @param length - The calculated extent.
 * @param inherited - The array's creator and the current Solve's write ancestry.
 * @param authority - The formula supplying the new positions.
 * @returns Only the repeated authored item declarations.
 */
export function readArrayRequests(state: State, id: number, length: number, inherited: ReactionAncestry | undefined, { schemaPath, kind, rank }: LayoutAuthority): BoundReactionRequest[] {
  const ownerPath = readTypedPath(state, id);
  const demands: BoundReactionRequest[] = [];
  const templates = readAncestorTemplates(state, id);
  for (let index = state.items[id]!.length; index < length; index++) {
    if (templates.has(readItemTemplate(state, id, index)))
      demands.push({ owner: id, ownerPath, path: [...ownerPath, index], schemaPath, kind, rank, inherited });
  }
  return demands;
}

/** Collect the template bindings on the current path once for the proposed positions. */
function readAncestorTemplates(state: State, id: number): Set<Graph> {
  const templates = new Set<Graph>();
  for (let owner = id; owner >= 0; owner = state.parent[owner]) templates.add(state.template[owner]);
  return templates;
}
