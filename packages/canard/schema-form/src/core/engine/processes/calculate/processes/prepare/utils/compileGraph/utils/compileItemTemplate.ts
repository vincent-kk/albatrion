import type { EdgeInput } from '../../../../../structures/contract/types/graphInput';
import type { CompileUnit, PendingArray } from '../../../types/compileUnit';
import { compileField } from './compileField';
import { createGraph } from './createGraph';
import { readBindingKey } from './readBindingKey';

/** Compile one template edge as a new unit appended to `units` and `into`; refuses a formula at its root. */
export function compileItemTemplate(
  unit: CompileUnit,
  id: number,
  candidates: readonly EdgeInput[],
  units: CompileUnit[],
  pending: PendingArray[],
  into: CompileUnit[],
): string | undefined {
  const edge = candidates[0];
  if (
    candidates.some((candidate) =>
      candidate.contributions.some((contribution) => contribution.derived),
    )
  )
    return 'derivedItemRoot';
  const itemKey = unit.ungatedReferences
    ? readBindingKey(candidates)
    : undefined;
  const recursive = itemKey && readAncestorTemplate(unit, itemKey);
  if (recursive) {
    units[0].graph.hasRecursiveLayout = true;
    recursive.isRecursive = true;
    into.push(recursive);
    return undefined;
  }
  const graph = createGraph();
  graph.level = unit.graph.level + 1;
  const template: CompileUnit = {
    itemKey,
    directGates: unit.directGates,
    compareContributions: unit.compareContributions,
    fixedInjections: unit.fixedInjections,
    ungatedReferences: unit.ungatedReferences,
    recursiveProperties: unit.recursiveProperties,
    graph,
    drafts: [],
    parent: unit,
    array: id,
    sites: new Map(),
    holders: [],
    cells: new Map(),
  };
  units.push(template);
  into.push(template);
  return compileField(template, edge, -1, undefined, pending, candidates);
}

/**
 * Find the nearest enclosing row with the same declarations.
 * @param unit - The template containing the list.
 * @param itemKey - The ordered binding key of the row to compile.
 * @returns The reusable row, or undefined for a new layout.
 */
function readAncestorTemplate(
  unit: CompileUnit,
  itemKey: string,
): CompileUnit | undefined {
  for (
    let ancestor: CompileUnit | null = unit;
    ancestor?.parent;
    ancestor = ancestor.parent
  )
    if (ancestor.itemKey === itemKey) return ancestor;
  return undefined;
}
