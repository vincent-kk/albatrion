import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import { LEAF } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../structures/graph/types/graph';
import type { CompileUnit } from '../../../types/compileUnit';
import { addOccurrence } from './addOccurrence';
import { createGraph } from './createGraph';

/**
 * Compile the template of the positions past a prefix that no `items` declares. Such a position holds a value of the
 * array and is no field: it never shows, so it has no node, no rule and no default (`Graph.isUndeclared`).
 * @param unit - The unit of the array.
 * @param id - The array.
 * @param units - Every unit; gains the template.
 * @returns The graph of the template.
 */
export function compileUndeclaredTail(
  unit: CompileUnit,
  id: number,
  units: CompileUnit[],
): Graph {
  const graph = createGraph();
  graph.level = unit.graph.level + 1;
  graph.isUndeclared = true;
  addOccurrence(graph, LEAF, unit.graph.pointer[id], $.Root, -1, 0);
  units.push({
    directGates: unit.directGates,
    compareContributions: unit.compareContributions,
    fixedInjections: unit.fixedInjections,
    ungatedReferences: unit.ungatedReferences,
    recursiveProperties: unit.recursiveProperties,
    graph,
    drafts: [],
    parent: unit,
    array: id,
    sink: { causes: undefined, sites: new Map() },
    holders: [],
    cells: new Map(),
  });
  return graph;
}
