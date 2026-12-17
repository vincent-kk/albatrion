import { K_OBJECT } from '../../../../../structures/contract/utils/kinds/kindBits';
import type { CompileUnit, PendingArray } from '../../../types/compileUnit';
import { REFUSAL_SEVERAL_BINDINGS } from '../../../constants/compileRefusal';
import { compileItemTemplate } from './compileItemTemplate';
import { compilePropertyRegion } from './compilePropertyRegion';
import { readItemCandidates } from './compileTemplates/readItemCandidates';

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
export function compileTemplates(
  entry: PendingArray,
  units: CompileUnit[],
  pending: PendingArray[],
): string | undefined {
  const [unit, id, edge, declaration] = entry;
  if (declaration === true)
    return compilePropertyRegion(unit, id, edge, units, pending);
  const layout = readItemCandidates(declaration ?? [edge]);
  if (layout.properties.length && (unit.graph.accept[id] & K_OBJECT) === 0)
    return 'arrayProperties';
  if (!layout.items) return layout.prefix.length ? 'tuple' : 'bareArray';
  if (
    !unit.directGates &&
    (layout.items.length !== 1 ||
      layout.prefix.some((candidates) => candidates.length !== 1))
  )
    return REFUSAL_SEVERAL_BINDINGS;
  const prefix: CompileUnit[] = [];
  for (const candidates of layout.prefix) {
    const feature = compileItemTemplate(
      unit,
      id,
      candidates,
      units,
      pending,
      prefix,
    );
    if (feature !== undefined) return feature;
  }
  const items: CompileUnit[] = [];
  const feature = compileItemTemplate(
    unit,
    id,
    layout.items,
    units,
    pending,
    items,
  );
  if (feature !== undefined) return feature;
  unit.graph.template[id] = items[0].graph;
  if (prefix.length)
    unit.graph.prefix[id] = prefix.map((template) => template.graph);
  return undefined;
}
