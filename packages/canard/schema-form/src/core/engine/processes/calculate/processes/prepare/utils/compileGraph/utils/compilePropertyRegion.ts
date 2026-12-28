import type { EdgeInput } from '../../../../../structures/contract/types/graphInput';
import type { CompileUnit, PendingArray } from '../../../types/compileUnit';
import { compileField } from './compileField';
import { createGraph } from './createGraph';
import { readBindingDeclaration } from './readBindingDeclaration';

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
  const authored = readBindingDeclaration(edge);
  const compiled = units.find(
    ({ isPropertyRegion, drafts }) =>
      isPropertyRegion &&
      drafts[0] &&
      readBindingDeclaration(drafts[0].edge) === authored,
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
    cells: new Map(),
    sites: new Map(),
  };
  units.push(region);
  regions.set(id, graph);
  return compileField(region, edge, -1, undefined, pending);
}
