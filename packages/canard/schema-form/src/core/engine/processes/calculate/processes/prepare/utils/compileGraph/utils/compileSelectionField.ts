import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import type { EdgeInput } from '../../../../../structures/contract/types/graphInput';
import {
  ARRAY,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { CompileUnit, PendingTemplate } from '../../../types/compileUnit';
import { compileChildren } from './compileChildren';
import { addTwin } from './compileSelectionField/addTwin';
import { collectSelectionRows } from './compileSelectionField/collectSelectionRows';
import { isFixedTerminal } from './isFixedTerminal';
import { noteMovable } from './standings/noteMovable';

/** Compile the structural occurrences of one selected address before binding any of its reads. */
export function compileSelectionField(
  unit: CompileUnit,
  edges: readonly EdgeInput[],
  parent: number,
  required: readonly string[] | undefined,
  pending: PendingTemplate[],
  compileChild: Parameters<typeof compileChildren>[5],
  shells: readonly EdgeInput[] | undefined,
): string | undefined {
  const { graph } = unit;
  const coordinates = new Map<number, EdgeInput[]>();
  const isTerminal = isFixedTerminal(edges);
  const refusal =
    collectSelectionRows(unit, edges, parent, coordinates, shells, isTerminal);
  if (refusal) return refusal;
  const segments =
    parent < 0 ? [] : [...unit.drafts[parent].segments, String(edges[0].name)];
  const pointer = joinPointer(segments);
  const twins = [...coordinates].map(([type, edges]) =>
    addTwin(unit, type, edges[0], parent, segments, pointer, required, isTerminal),
  );
  if (parent >= 0) graph.childByKey[parent]!.set(String(edges[0].name), twins);
  const first = twins[0];
  (unit.selectionCandidates ??= new Map()).set(first, edges);
  noteMovable(unit, parent, edges);
  let index = 0;
  for (const owners of coordinates.values()) {
    const edge = owners[0];
    const id = twins[index];
    graph.slot[id] = first;
    graph.twinsBefore[id] = index === 0 ? null : twins.slice(0, index);
    graph.twinsAfter[id] =
      index + 1 === twins.length ? null : twins.slice(index + 1);
    if (graph.kind[id] === ARRAY) pending.push([unit, id, edge, owners]);
    if (
      graph.kind[id] === OBJECT &&
      shells &&
      owners.some((owner) => shells.includes(owner))
    )
      pending.push([unit, id, edge, owners, true]);
    else if (graph.kind[id] === OBJECT) {
      const feature = compileChildren(
        unit,
        edge,
        id,
        undefined,
        pending,
        compileChild,
        owners,
      );
      if (feature) return feature;
    }
    index++;
  }
  return undefined;
}
