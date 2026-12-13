import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import type { EdgeInput } from '../../../../../types/engineContract/formInput';
import { ARRAY, OBJECT } from '../../../../constants/occurrenceKinds';
import type { CompileUnit, PendingArray } from '../../../../types/compileUnit';
import { compileChildren } from './compileChildren';
import { addTwin } from './compileSelectionField/addTwin';
import { collectSelectionRows } from './compileSelectionField/collectSelectionRows';

/** Compile the structural occurrences of one selected address before binding any of its reads. */
export function compileSelectionField(
  unit: CompileUnit,
  edges: readonly EdgeInput[],
  parent: number,
  required: readonly string[] | undefined,
  pending: PendingArray[],
  compileChild: Parameters<typeof compileChildren>[5],
): string | undefined {
  const { g } = unit;
  const coordinates = new Map<number, EdgeInput[]>();
  const refusal = collectSelectionRows(unit, edges, parent, coordinates);
  if (refusal) return refusal;
  const segments =
    parent < 0 ? [] : [...unit.drafts[parent].segments, String(edges[0].name)];
  const pointer = segments.length
    ? $.Separator + segments.join($.Separator)
    : $.Root;
  const twins = [...coordinates].map(([type, edges]) =>
    addTwin(unit, type, edges[0], parent, segments, pointer, required),
  );
  g.byPointer.set(pointer, twins);
  if (parent >= 0) g.childByKey[parent]!.set(String(edges[0].name), twins);
  const first = twins[0];
  (unit.selectionCandidates ??= new Map()).set(first, edges);
  let index = 0;
  for (const owners of coordinates.values()) {
    const edge = owners[0];
    const id = twins[index];
    g.slot[id] = first;
    g.twinsBefore[id] = index === 0 ? null : twins.slice(0, index);
    g.twinsAfter[id] =
      index + 1 === twins.length ? null : twins.slice(index + 1);
    if (g.kind[id] === ARRAY) pending.push([unit, id, edge, owners]);
    if (g.kind[id] === OBJECT) {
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
