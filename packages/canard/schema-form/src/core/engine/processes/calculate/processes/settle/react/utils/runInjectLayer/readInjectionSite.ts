import type { CallbackSite, SchemaSite } from '../../../../../structures/contract/types/calculator';
import type { State } from '../../../../../structures/state/types/state';
import type { ReactionRequest } from '../../../../../structures/state/types/reactionLineage';
import { formatReactionPath } from '../../../../../structures/state/utils/address/formatReactionPath';
import { readAtPath } from '../../../../../structures/state/utils/address/readAtPath';

/**
 * Supply the adapter with the schema and value channels of this layer (MODEL 268).
 * @param state - The completed Solve.
 * @param request - The firing occurrence and declaration.
 * @param output - The immutable root output for this layer.
 * @returns The contract site; the adapter composes the public context.
 */
export function readInjectionSite(state: State, request: ReactionRequest, output: unknown): CallbackSite {
  const parent = state.parent[request.owner];
  const parentValue = parent < 0 ? null : readAtPath(output, request.path.slice(0, -1));
  const { edge, selections, kinds } = state.graph.injectionFacts!.get(state.template[request.owner])![state.local[request.owner]];
  return {
    path: formatReactionPath(request.path), schemaPath: request.schemaPath,
    self: { edge, selections, kinds, hasTypeConflict: false },
    parent: parent < 0 ? undefined : readSchemaSite(state, parent),
    injectionView: {
      parentValue, rootValue: output, root: readSchemaSite(state, 0),
      context: state.solved[state.graph.contextSlots[0][1]],
    },
  };
}

/**
 * Read the selected metadata for a live fixed-layout occurrence.
 * @param state - The completed Solve.
 * @param id - The occurrence with schema facts.
 * @returns The selected schema site.
 */
function readSchemaSite(state: State, id: number): SchemaSite {
  const { edge, selections, kinds } = state.graph.injectionFacts!.get(state.template[id])![state.local[id]];
  return { edge, selections, kinds, hasTypeConflict: false };
}
