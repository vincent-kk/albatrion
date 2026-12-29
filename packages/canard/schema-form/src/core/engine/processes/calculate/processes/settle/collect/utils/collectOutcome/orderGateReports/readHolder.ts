import type { EdgeInput } from '../../../../../../structures/contract/types/graphInput';
import type { FieldFacts } from '../../../../../../structures/graph/types/compiledGraph';
import type { Graph } from '../../../../../../structures/graph/types/graph';
import type { TemplateUse } from '../../../../../../structures/graph/types/templateUse';
import { readCandidates } from '../../../../../../structures/graph/utils/ranks/readCandidates';
import { readItemCandidates } from '../../../../../../structures/graph/utils/ranks/readItemCandidates';
import type { InstanceMap } from '../../../../../../structures/state/types/occurrenceTable';
import type { State } from '../../../../../../structures/state/types/state';
import { readInstanceHolder } from '../../../../utils/instances/readInstanceHolder';

/** A place in the compiled form with the instance of its graph in the open one. */
export interface HeldPlace extends TemplateUse {
  readonly map: InstanceMap;
}

/**
 * Read what holds a place in the open form: the object around a field, the list of a row, or for the coordinate that
 * stands for a recursive property the property itself.
 * @param state - The open form.
 * @param facts - The fields of every graph.
 * @param place - The place.
 * @returns The holder, or undefined at the root of the form.
 */
export function readHolder(
  state: State,
  facts: ReadonlyMap<Graph, readonly FieldFacts[]>,
  { graph, local, map }: HeldPlace,
): HeldPlace | undefined {
  const parent = graph.parent[local];
  if (parent >= 0) return { graph, local: parent, position: 0, map };
  const holder = readInstanceHolder(state, map);
  if (holder < 0) return undefined;
  const template = { owners: readCandidates(facts, { graph, local }) };
  const around = {
    graph: state.template[holder],
    local: state.local[holder],
    map: state.instanceMap[holder],
  };
  const { edge, typeEdges = [edge] } = facts.get(around.graph)![around.local];
  if (holder === map[0])
    return { ...around, place: { candidates: typeEdges, template } };
  const position = state.pos[state.slot[map[0]]];
  const candidates = readRowEdges(typeEdges, position);
  return { ...around, position, place: { candidates, template } };
}
/** Read the edges that offer the row at a position of a list. */
function readRowEdges(
  list: readonly EdgeInput[],
  position: number,
): readonly EdgeInput[] {
  const { prefix, items } = readItemCandidates(list);
  return prefix[position] ?? items ?? [];
}
