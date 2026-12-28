import type { EdgeInput } from '../../../../../structures/contract/types/graphInput';
import type { CompileUnit, PendingArray } from '../../../types/compileUnit';
import { compileField } from './compileField';
import { createGraph } from './createGraph';
import { readBindingKey } from './readBindingKey';

/** Bind a recursive property to the one graph that expands its own declaration. */
export function compilePropertyRegion(
  unit: CompileUnit,
  id: number,
  edge: EdgeInput,
  units: CompileUnit[],
  pending: PendingArray[],
): string | undefined {
  units[0].graph.hasRecursiveLayout = true;
  const regions = (unit.graph.propertyRegions ??= new Map());
  const binding = readBindingKey([edge]);
  const compiled = units.find(
    ({ isPropertyRegion, drafts }) =>
      isPropertyRegion &&
      drafts[0] &&
      readBindingKey([drafts[0].edge]) === binding,
  );
  if (compiled) {
    regions.set(id, compiled.graph);
    return undefined;
  }
  const graph = createGraph();
  graph.level = unit.graph.level + 1;
  const region: CompileUnit = {
    ...unit,
    graph,
    selectionCandidates: undefined,
    itemKey: undefined,
    isRecursive: undefined,
    parent: unit,
    array: unit.graph.parent[id],
    isPropertyRegion: true,
    drafts: [],
    holders: [],
    sites: new Map(),
  };
  units.push(region);
  regions.set(id, graph);
  return compileField(region, edge, -1, undefined, pending);
}
