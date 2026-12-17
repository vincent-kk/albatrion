import type { CallbackSite, SchemaSite } from '../../../../../structures/contract/types/formEngine';
import type { Form } from '../../../../../structures/state/types/form';
import type { ReactionRequest } from '../../../../../structures/state/types/reactionLineage';
import { formatReactionPath } from '../../../../../structures/state/utils/address/formatReactionPath';
import { readAtPath } from '../../../../../structures/state/utils/address/readAtPath';

/**
 * Supply the adapter with the schema and value channels of this layer (MODEL 268).
 * @param form - The completed Solve.
 * @param request - The firing occurrence and declaration.
 * @param output - The immutable root output for this layer.
 * @returns The contract site; the adapter composes the public context.
 */
export function readInjectionSite(form: Form, request: ReactionRequest, output: unknown): CallbackSite {
  const parent = form.parent[request.owner];
  const parentValue = parent < 0 ? null : readAtPath(output, request.path.slice(0, -1));
  const { edge, selections, kinds } = form.graph.injectionFacts!.get(form.template[request.owner])![form.local[request.owner]];
  return {
    path: formatReactionPath(request.path), schemaPath: request.schemaPath,
    self: { edge, selections, kinds, hasTypeConflict: false },
    parent: parent < 0 ? undefined : readSchemaSite(form, parent),
    injectionView: {
      parentValue, rootValue: output, root: readSchemaSite(form, 0),
      context: form.solved[form.graph.contextSlots[0][1]],
    },
  };
}

/**
 * Read the selected metadata for a live fixed-layout occurrence.
 * @param form - The completed Solve.
 * @param id - The occurrence with schema facts.
 * @returns The selected schema site.
 */
function readSchemaSite(form: Form, id: number): SchemaSite {
  const { edge, selections, kinds } = form.graph.injectionFacts!.get(form.template[id])![form.local[id]];
  return { edge, selections, kinds, hasTypeConflict: false };
}
