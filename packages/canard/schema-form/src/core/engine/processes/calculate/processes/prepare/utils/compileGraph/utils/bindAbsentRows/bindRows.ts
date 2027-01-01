import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';
import { ABSENT_ROWS } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { CompileUnit } from '../../../../types/compileUnit';
import { addOccurrence } from '../addOccurrence';
import { createListReader } from './createListReader';
import { createRowsSelector } from './createRowsSelector';
import type { AbsentScope } from './types/absentScope';

/** Bind the rows of one list. */
export function bindRows(
  unit: CompileUnit,
  list: number,
  context: number,
  scope: AbsentScope,
): void {
  const { graph, holders } = unit;
  const { consumedOccurrences, reader } = createListReader(unit, list, context);
  const select = createRowsSelector(unit, list, reader, scope);
  const rows = (graph.absentRows ??= new Map());
  if (!consumedOccurrences.length) {
    rows.set(list, select([]));
    return;
  }
  const pointer = graph.pointer[list];
  const rule = addOccurrence(graph, ABSENT_ROWS, pointer, $.Root, -1, 0);
  graph.owner[rule] = list;
  graph.formula[rule] = select;
  graph.reads[rule] = consumedOccurrences;
  holders.push(consumedOccurrences);
  const rules = (graph.fixedFlags ??= new Map());
  rules.set(list, [...(rules.get(list) ?? []), rule]);
  rows.set(list, rule);
}
