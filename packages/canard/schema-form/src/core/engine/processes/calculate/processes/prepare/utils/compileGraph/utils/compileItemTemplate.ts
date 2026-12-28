import type { EdgeInput } from '../../../../../structures/contract/types/graphInput';
import type { CompileUnit, PendingArray } from '../../../types/compileUnit';
import { compileField } from './compileField';
import { createGraph } from './createGraph';
import { readBindingDeclaration } from './readBindingDeclaration';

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
  const recursive = unit.ungatedReferences && readAncestorTemplate(unit, edge);
  if (recursive) {
    units[0].graph.hasRecursiveLayout = true;
    recursive.isRecursive = true;
    into.push(recursive);
    return undefined;
  }
  const graph = createGraph();
  graph.level = unit.graph.level + 1;
  const template: CompileUnit = {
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
    compilation: unit.compilation,
  };
  units.push(template);
  into.push(template);
  return compileField(template, edge, -1, undefined, pending, candidates);
}

/** Find an already compiled occurrence of the same item declaration. */
function readAncestorTemplate(
  unit: CompileUnit,
  edge: EdgeInput,
): CompileUnit | undefined {
  const declaration = readBindingDeclaration(edge);
  for (
    let ancestor: CompileUnit | null = unit;
    ancestor?.parent;
    ancestor = ancestor.parent
  ) {
    const bound = ancestor.drafts[0].edge;
    if (
      bound === edge ||
      (bound.kind === edge.kind &&
        readBindingDeclaration(bound) === declaration)
    )
      return ancestor;
  }
  return undefined;
}
