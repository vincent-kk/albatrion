import { REFUSAL_OPTIONS_TERMINAL } from '../../../constants/compileRefusal';
import type { Graph } from '../../../../../structures/graph/types/graph';
import type { CompileUnit, PendingTemplate } from '../../../types/compileUnit';
import { compileItemTemplate } from './compileItemTemplate';
import { compilePropertyRegion } from './compilePropertyRegion';
import { compileUndeclaredRow } from './compileUndeclaredRow';
import { mixesFixedTerminals } from './mixesFixedTerminals';
import { readItemCandidates } from '../../../../../structures/graph/utils/ranks/readItemCandidates';

/**
 * Compile what one field keeps apart from its graph: the level below a recursive property, or the item template and the
 * tuple prefix templates of an array. Each is a unit of its own, one nesting level below the graph of the field. Those of
 * an array stand in its `template` and `prefix` columns, so that `finalize` completes them with the enclosing graph. Each
 * template receives every candidate at its position.
 * @param entry - The field and the unit it was compiled in.
 * @param units - Every unit, outermost first; gains the new templates.
 * @param pending - Collects the fields of the new templates that have some of their own.
 * @returns The short name of the first unsupported feature, or undefined.
 */
export function compileTemplates(
  entry: PendingTemplate,
  units: CompileUnit[],
  pending: PendingTemplate[],
): string | undefined {
  const [unit, id, edge, owners = [edge], isPropertyRegion] = entry;
  if (owners.length > 1)
    unit.drafts[id] = { ...unit.drafts[id], typeEdges: owners };
  if (isPropertyRegion)
    return compilePropertyRegion(unit, id, owners, units, pending);
  const layout = readItemCandidates(owners);
  if (
    layout.prefix.length > 0 &&
    mixesFixedTerminals(layout.items ? [...layout.prefix, layout.items] : layout.prefix)
  )
    return REFUSAL_OPTIONS_TERMINAL;
  const prefix: Graph[] = [];
  for (const [position, candidates] of layout.prefix.entries()) {
    if (candidates.length === 0) {
      prefix.push(compileUndeclaredRow(unit, id, units));
      continue;
    }
    const row: CompileUnit[] = [];
    const feature = compileItemTemplate(
      unit,
      id,
      candidates,
      units,
      pending,
      row,
      position,
    );
    if (feature !== undefined) return feature;
    prefix.push(row[0].graph);
  }
  if (layout.items) {
    const items: CompileUnit[] = [];
    const feature = compileItemTemplate(
      unit,
      id,
      layout.items,
      units,
      pending,
      items,
      layout.prefix.length,
    );
    if (feature !== undefined) return feature;
    unit.graph.template[id] = items[0].graph;
  } else unit.graph.template[id] = compileUndeclaredRow(unit, id, units);
  if (prefix.length) unit.graph.prefix[id] = prefix;
  return undefined;
}
