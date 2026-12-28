import type {
  CallbackSite,
  SchemaSite,
} from '../../../../../structures/contract/types/calculator';
import type { ReactionPath } from '../../../../../structures/state/types/reactionPath';
import type { State } from '../../../../../structures/state/types/state';
import { formatPath } from '../../../../../structures/state/utils/address/formatPath';
import { readAtPath } from '../../../../../structures/state/utils/address/readAtPath';
import { readSelection } from '../../../../../structures/state/utils/selections/readSelection';

/**
 * Supply the adapter with the schema and value channels of this wave.
 * @param state - The state at the start of the wave.
 * @param request - The field that runs the handler, its address and the authored address of the declaration.
 * @param output - The root output every handler of the wave reads.
 * @returns The contract site; the adapter composes the public context.
 */
export function readInjectionSite(
  state: State,
  request: {
    readonly owner: number;
    readonly path: ReactionPath;
    readonly schemaPath: string;
  },
  output: unknown,
): CallbackSite {
  const parent = state.parent[request.owner];
  const parentValue =
    parent < 0 ? null : readAtPath(output, request.path.slice(0, -1));
  return {
    path: formatPath(request.path),
    schemaPath: request.schemaPath,
    self: readSchemaSite(state, request.owner),
    parent: parent < 0 ? undefined : readSchemaSite(state, parent),
    injectionView: {
      parentValue,
      rootValue: output,
      root: readSchemaSite(state, 0),
      context: state.solved[state.graph.contextSlots[0][1]],
    },
  };
}

/**
 * Read the declarations that apply to a live field.
 * @param state - The form the wave read.
 * @param id - The field.
 * @returns The selection in effect, or the declarations of a field that no condition selects for.
 */
function readSchemaSite(state: State, id: number): SchemaSite {
  const selection = readSelection(state, id);
  if (selection) return selection;
  const { edge, selections, kinds } = state.graph.injectionFacts!.get(
    state.template[id],
  )![state.local[id]];
  return { edge, selections, kinds, hasTypeConflict: false };
}
