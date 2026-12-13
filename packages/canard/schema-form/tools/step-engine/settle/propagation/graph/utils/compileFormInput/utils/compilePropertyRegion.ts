import type { CompileUnit, PendingArray } from '../../../../types/compileUnit';
import type { EdgeInput } from '../../../../../types/engineContract/formInput';
import { compileField } from './compileField';
import { createGraph } from './createGraph';
import { readBindingDeclaration } from './readBindingDeclaration';

/** Bind a recursive property to the one graph that expands its own declaration. */
export function compilePropertyRegion(unit: CompileUnit, id: number, edge: EdgeInput, units: CompileUnit[], pending: PendingArray[]): string | undefined {
  units[0].g.hasRecursiveLayout = true;
  const regions = unit.g.propertyRegions ??= new Map();
  const authored = readBindingDeclaration(edge);
  const compiled = units.find(({ isPropertyRegion, drafts }) => isPropertyRegion && drafts[0] && readBindingDeclaration(drafts[0].edge) === authored);
  if (compiled) { regions.set(id, compiled.g); return undefined; }
  const g = createGraph();
  g.level = unit.g.level + 1;
  const region: CompileUnit = { ...unit, g, parent: unit, array: unit.g.parent[id], isPropertyRegion: true, drafts: [], holders: [], cells: new Map(), sink: { causes: undefined, sites: new Map() } };
  units.push(region);
  regions.set(id, g);
  return compileField(region, edge, -1, undefined, pending);
}
