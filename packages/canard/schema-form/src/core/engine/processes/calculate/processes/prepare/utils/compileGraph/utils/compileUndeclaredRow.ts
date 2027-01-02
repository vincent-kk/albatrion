import { createStandings } from './standings/createStandings';
import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import { LEAF } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../structures/graph/types/graph';
import type { CompileUnit } from '../../../types/compileUnit';
import { addOccurrence } from './addOccurrence';
import { createGraph } from './createGraph';

/**
 * Compile the template of the positions that no declaration offers: those past a tuple without `items`, and a place of the tuple
 * without a schema. Such a position holds a value of the array and is no field: it never shows, so it has no node, no rule and no
 * default (`Graph.isUndeclared`).
 * @param unit - The unit of the array.
 * @param id - The array.
 * @param units - Every unit; gains the template.
 * @returns The graph of the template.
 */
export function compileUndeclaredRow(
  unit: CompileUnit,
  id: number,
  units: CompileUnit[],
): Graph {
  const graph = createGraph();
  graph.isUndeclared = true;
  addOccurrence(graph, LEAF, unit.graph.pointer[id], $.Root, -1, 0);
  units.push({
    compareContributions: unit.compareContributions,
    graph,
    drafts: [],
    parent: unit,
    parentOccurrence: id,
    sites: new Map(),
    holders: [],
    ...createStandings(),
    compilation: unit.compilation,
  });
  return graph;
}
