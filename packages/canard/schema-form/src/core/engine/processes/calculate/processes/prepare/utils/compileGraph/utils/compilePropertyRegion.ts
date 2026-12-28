import type { EdgeInput } from '../../../../../structures/contract/types/graphInput';
import type { CompileUnit, PendingArray } from '../../../types/compileUnit';
import { compileField } from './compileField';
import { createGraph } from './createGraph';
import { readBindingKey } from './readBindingKey';

/**
 * Reserve a graph before expanding its ordered group, including any back edge to itself.
 * @param unit - Enclosing unit at the first or a subsequent use.
 * @param id - Object slot reserved for the group.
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
  const binding = JSON.stringify([unit.graph.kind[id], edge.name, readBindingKey(owners)]);
  const registry = (unit.compilation.regionsByBinding ??= new Map());
  const compiled = registry.get(binding);
  if (compiled) {
    regions.set(id, compiled);
    return undefined;
  }
  const graph = createGraph();
  graph.level = unit.graph.level + 1;
  const region: CompileUnit = {
    directGates: unit.directGates,
    compareContributions: unit.compareContributions,
    compilation: unit.compilation,
    graph,
    parent: unit,
    array: unit.graph.parent[id],
    isPropertyRegion: true,
    drafts: [],
    holders: [],
    sites: new Map(),
  };
  units.push(region);
  registry.set(binding, graph);
  regions.set(id, graph);
  return compileField(region, edge, -1, undefined, pending, owners);
}
