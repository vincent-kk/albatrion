import type {
  AbsentRows,
  SchemaSite,
} from '../../../../../../structures/contract/types/calculator';
import type { State } from '../../../../../../structures/state/types/state';
import { isAbsentRows } from '../../../../../../structures/state/utils/selections/isAbsentRows';
import { readSelection } from '../../../../../../structures/state/utils/selections/readSelection';

/** The declarations of a field, and what it shows of the rows that are not there. */
interface DeclaredSite {
  /** What a handler can read of the declarations. */
  readonly site: SchemaSite;
  /** Present on a list with declared rows. They are selected when the handler reads the schema of the list. */
  readonly readRows?: () => AbsentRows | undefined;
}

/**
 * Read the declarations that apply to a live field.
 * @param state - The form the wave read.
 * @param id - The field.
 * @returns The selection in effect, or the declarations of a field that no condition selects for.
 */
export function readDeclaredSite(state: State, id: number): DeclaredSite {
  const site = readSelection(state, id) ?? readFixedSite(state, id);
  const rows = state.template[id].absentRows?.get(state.local[id]);
  if (rows === undefined) return { site };
  const readRows =
    typeof rows === 'number'
      ? readRowsSelector(state, state.instanceMap[id][rows])
      : () => rows;
  return { site, readRows };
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
