import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import type { EdgeInput } from '../../../../../structures/contract/types/graphInput';
import { OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { CompileUnit, PendingTemplate } from '../../../types/compileUnit';
import { addOccurrence } from './addOccurrence';
import { compileChildren } from './compileChildren';
import { compileField } from './compileField';
import { openTemplate } from './openTemplate';
import { readRequiredNames } from './readRequiredNames';

/**
 * Compile the fields below a recursive property, once for all properties that ask their place the same. The property
 * itself stays in the graph that holds it, with its conditions, its flags and the other types of its address. Coordinate 0
 * stands for it, so that its fields have a parent.
 * @param unit - The unit that holds the property; gains what it has to answer.
 * @param id - The property, at its object type.
 * @param candidates - Every object owner at the address, in layout order.
 * @param units - Compilation order, with the root first; gains a new template.
 * @param pending - Collects the lists and regions below a new template.
 * @returns The first unsupported feature, or undefined.
 */
export function compilePropertyRegion(
  unit: CompileUnit,
  id: number,
  candidates: readonly EdgeInput[],
  units: CompileUnit[],
  pending: PendingTemplate[],
): string | undefined {
  // No kinds stand here for a property whose declarations a selection chooses, so the name tells the two apart.
  const accept = unit.graph.accept[id];
  const name = String(candidates[0].name);
  const isBelowSelection =
    unit.selectionCandidates?.has(unit.graph.slot[id]) === true;
  const { template, owners } = openTemplate(
    unit,
    { id, candidates, name: [accept, name] },
    units,
    { isPropertyRegion: true },
  );
  const { graph, drafts } = template;
  (unit.graph.propertyRegions ??= new Map()).set(id, graph);
  if (!owners) return undefined;
  const [edge] = owners;
  const root = addOccurrence(graph, OBJECT, $.Root, name, -1, 0);
  graph.accept[root] = accept;
  graph.ntype[root] = unit.graph.ntype[id];
  drafts[root] = {
    ...unit.drafts[id],
    edge,
    regionEdges: owners,
    segments: [],
  };
  return compileChildren(
    template,
    edge,
    root,
    isBelowSelection ? undefined : readRequiredNames(unit.drafts[id].facets),
    pending,
    compileField,
    owners,
  );
}
