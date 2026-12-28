import type { EdgeInput } from '../../../../../../structures/contract/types/graphInput';
import type { FieldFacts } from '../../../../../../structures/graph/types/compiledGraph';
import type { Graph } from '../../../../../../structures/graph/types/graph';
import type { TemplateUse } from '../../../../../../structures/graph/types/templateUse';
import { readCandidates } from '../../../../../../structures/graph/utils/ranks/readCandidates';
import { readItemCandidates } from '../../../../../../structures/graph/utils/ranks/readItemCandidates';
import type { State } from '../../../../../../structures/state/types/state';

/** A place in the compiled form with the occurrence that stands there in the open one. */
export interface HeldPlace extends TemplateUse {
  readonly at: number;
}

/**
 * Read what holds a place in the open form: the object around a field, the list of a row, or for the coordinate that
 * stands for a recursive property the property itself.
 * @param state - The open form.
 * @param facts - The fields of every graph.
 * @param place - The place; the coordinate that stands for a property has the occurrence of the property.
 * @returns The holder, or undefined at the root of the form.
 */
export function readHolder(
  state: State,
  facts: ReadonlyMap<Graph, readonly FieldFacts[]>,
  { graph, local, at }: HeldPlace,
): HeldPlace | undefined {
  const parent = graph.parent[local];
  if (parent >= 0)
    return { graph, local: parent, position: 0, at: state.parent[at] };
  if (graph === state.graph) return undefined;
  const template = { owners: readCandidates(facts, { graph, local }) };
  const isProperty = graph !== state.template[at];
  const holder = isProperty ? at : state.parent[at];
  const around = { graph: state.template[holder], local: state.local[holder] };
  const { edge, typeEdges = [edge] } = facts.get(around.graph)![around.local];
  if (isProperty)
    return { ...around, place: { candidates: typeEdges, template }, at: holder };
  const position = state.pos[state.slot[at]];
  const candidates = readRowEdges(typeEdges, position);
  return { ...around, position, place: { candidates, template }, at: holder };
}
/** Read the edges that offer the row at a position of a list. */
function readRowEdges(
  list: readonly EdgeInput[],
  position: number,
): readonly EdgeInput[] {
  const { prefix, items } = readItemCandidates(list);
  return prefix[position] ?? items ?? [];
}
