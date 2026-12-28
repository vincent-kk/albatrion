import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import type { EdgeInput } from '../../../../../structures/contract/types/graphInput';
import { OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { CompileUnit, PendingArray } from '../../../types/compileUnit';
import { addOccurrence } from './addOccurrence';
import { compileChildren } from './compileChildren';
import { compileField } from './compileField';
import { createGraph } from './createGraph';
import { readBindingKey } from './readBindingKey';
import { readRequiredNames } from './readRequiredNames';

/**
 * Compile the fields below a recursive property, once for all properties whose declarations are the same. The property
 * itself stays in the graph that holds it, with its conditions, its flags and the other types of its address. Coordinate 0
 * stands for it, so that its fields have a parent.
 * @param unit - The unit that holds the property.
 * @param id - The property, at its object type.
 * @param owners - Every object owner at the address, in candidate order.
 * @param units - Compilation order, with the root first.
 * @param pending - Queue for arrays and regions below the group.
 * @returns The first unsupported feature, or undefined when linked.
 */
export function compilePropertyRegion(
  unit: CompileUnit,
  id: number,
  owners: readonly EdgeInput[],
  units: CompileUnit[],
  pending: PendingArray[],
): string | undefined {
  units[0].graph.hasRecursiveLayout = true;
  const regions = (unit.graph.propertyRegions ??= new Map());
  const edge = owners[0];
  const accept = unit.graph.accept[id];
  const isBelowSelection =
    unit.selectionCandidates?.has(unit.graph.slot[id]) === true;
  const binding = JSON.stringify([
    accept,
    edge.name,
    isBelowSelection,
    readBindingKey(owners),
  ]);
  const registry = (unit.compilation.regionsByBinding ??= new Map());
  const compiled = registry.get(binding);
  if (compiled) {
    regions.set(id, compiled);
    return undefined;
  }
  const graph = createGraph();
  const region: CompileUnit = {
    directGates: unit.directGates,
    compareContributions: unit.compareContributions,
    compilation: unit.compilation,
    graph,
    parent: unit,
    array: unit.graph.parent[id],
    isPropertyRegion: true,
    isBelowSelection,
    drafts: [],
    holders: [],
    sites: new Map(),
  };
  units.push(region);
  registry.set(binding, graph);
  regions.set(id, graph);
  const root = addOccurrence(graph, OBJECT, $.Root, String(edge.name), -1, 0);
  graph.accept[root] = accept;
  graph.ntype[root] = unit.graph.ntype[id];
  region.drafts[root] = {
    ...unit.drafts[id],
    edge,
    regionEdges: owners,
    segments: [],
  };
  return compileChildren(
    region,
    edge,
    root,
    isBelowSelection ? undefined : readRequiredNames(unit.drafts[id].facets),
    pending,
    compileField,
    owners,
  );
}
