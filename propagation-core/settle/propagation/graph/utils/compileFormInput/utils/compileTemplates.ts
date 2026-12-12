import type { CompileUnit, PendingArray } from '../../../../types/compileUnit';
import type { EdgeInput } from '../../../../../types/engineContract/formInput';
import { compileField } from './compileField';
import { createGraph } from './createGraph';

/**
 * Compile the item template and the tuple prefix templates of one array field (MODEL 86, "Templates"): each is a unit of
 * its own, one nesting level below the array's graph, set on the array's `template` and `prefix` columns so that
 * `finalize` completes it with its enclosing graph. Refuses, by name, an array outside the compiled scope: several
 * candidates for one position, named children, a tuple with no tail template (raw extras), a bare array, and a formula
 * at a template's root (the computing part does not build one).
 * @param entry - The array field and the unit it was compiled in.
 * @param units - Every unit, outermost first; gains the new templates.
 * @param pending - Collects the array fields of the new templates.
 * @returns The short name of the first unsupported feature, or undefined.
 */
export function compileTemplates(entry: PendingArray, units: CompileUnit[], pending: PendingArray[]): string | undefined {
  const [unit, id, edge] = entry;
  const layout = edge.layout();
  if (layout.properties.length) return 'arrayProperties';
  if (!layout.items) return layout.prefix.length ? 'tuple' : 'bareArray';
  if (layout.items.length !== 1 || layout.prefix.some((candidates) => candidates.length !== 1)) return 'severalBindings';
  const prefix: CompileUnit[] = [];
  for (const [candidate] of layout.prefix) {
    const feature = compileTemplate(unit, id, candidate, units, pending, prefix);
    if (feature !== undefined) return feature;
  }
  const items: CompileUnit[] = [];
  const feature = compileTemplate(unit, id, layout.items[0], units, pending, items);
  if (feature !== undefined) return feature;
  unit.g.template[id] = items[0].g;
  if (prefix.length) unit.g.prefix[id] = prefix.map((template) => template.g);
  return undefined;
}

/** Compile one template edge as a new unit appended to `units` and `into`; refuses a formula at its root. */
function compileTemplate(unit: CompileUnit, id: number, edge: EdgeInput, units: CompileUnit[], pending: PendingArray[], into: CompileUnit[]): string | undefined {
  if (edge.contributions.some((contribution) => contribution.derived)) return 'derivedItemRoot';
  const g = createGraph();
  g.level = unit.g.level + 1;
  const template: CompileUnit = { g, drafts: [], parent: unit, array: id, sink: { causes: new Map(), sites: new Map() }, holders: [], cells: new Map() };
  units.push(template);
  into.push(template);
  return compileField(template, edge, -1, undefined, pending);
}
