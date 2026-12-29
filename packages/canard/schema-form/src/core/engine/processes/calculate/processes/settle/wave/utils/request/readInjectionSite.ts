import type {
  AbsentRows,
  CallbackSite,
  SchemaSite,
} from '../../../../../structures/contract/types/calculator';
import type { ReactionPath } from '../../../../../structures/state/types/reactionPath';
import type { State } from '../../../../../structures/state/types/state';
import { formatPath } from '../../../../../structures/state/utils/address/formatPath';
import { readAtPath } from '../../../../../structures/state/utils/address/readAtPath';
import { isAbsentRows } from '../../../../../structures/state/utils/selections/isAbsentRows';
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
 * @returns The selection in effect, or the declarations of a field that no condition selects for. What a list shows of the rows
 *   that are not there is selected when the handler reads its schema.
 */
function readSchemaSite(state: State, id: number): SchemaSite {
  const site = readSelection(state, id) ?? readFixedSite(state, id);
  const rows = state.template[id].absentRows?.get(state.local[id]);
  if (rows === undefined) return site;
  if (typeof rows !== 'number') return { ...site, absentRows: rows };
  const select = readRowsSelector(state, state.instanceMap[id][rows]);
  return {
    ...site,
    get absentRows() {
      return select();
    },
  };
}

/** Read the declarations of a field that no condition selects for. */
function readFixedSite(state: State, id: number): SchemaSite {
  const { edge, selections, kinds } = state.graph.injectionFacts!.get(
    state.template[id],
  )![state.local[id]];
  return { edge, selections, kinds, hasTypeConflict: false };
}

/**
 * Take what the rows of a list are selected by as the wave read it. The occurrence that holds the selection is decided after the
 * last wave, so a handler cannot read it there.
 */
function readRowsSelector(
  state: State,
  rule: number,
): () => AbsentRows | undefined {
  const graph = state.template[rule];
  const local = state.local[rule];
  const facts = graph.readConsumed![local](state, rule, graph, local);
  return () => {
    const rows = graph.formula[local]!(facts);
    return isAbsentRows(rows) ? rows : undefined;
  };
}
