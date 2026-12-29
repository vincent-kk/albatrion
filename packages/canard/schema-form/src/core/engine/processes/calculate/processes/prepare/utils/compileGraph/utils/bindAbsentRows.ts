import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import { ABSENT_ROWS } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { CompileUnit } from '../../../types/compileUnit';
import { addOccurrence } from './addOccurrence';
import { createListReader } from './bindAbsentRows/createListReader';
import { createRowsSelector } from './bindAbsentRows/createRowsSelector';

/**
 * Bind what each list of a unit shows of the rows that are not there yet. A condition around a row is asked as it stands. One
 * that the row states itself is asked too when it reads nothing of the row, and leaves its piece out when it does.
 * @param unit - The unit, after the rules of every unit are bound; its graph gains the facts, and an occurrence that holds them
 *   for each list where a condition can change them.
 * @param context - The occurrence of the context in the root unit.
 */
export function bindAbsentRows(unit: CompileUnit, context: number): void {
  const { graph, holders, places = [] } = unit;
  const lists = new Set(
    places.flatMap(({ id, position }) => (position === undefined ? [] : id)),
  );
  for (const list of lists) {
    const { consumed, reader } = createListReader(unit, list, context);
    const select = createRowsSelector(unit, list, reader, []);
    const rows = (graph.absentRows ??= new Map());
    if (!consumed.length) {
      rows.set(list, select([]));
      continue;
    }
    const pointer = graph.pointer[list];
    const rule = addOccurrence(graph, ABSENT_ROWS, pointer, $.Root, -1, 0);
    graph.owner[rule] = list;
    graph.formula[rule] = select;
    graph.reads[rule] = consumed;
    holders.push(consumed);
    const rules = (graph.fixedFlags ??= new Map());
    rules.set(list, [...(rules.get(list) ?? []), rule]);
    rows.set(list, rule);
  }
}
