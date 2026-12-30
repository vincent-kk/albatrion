import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import { ABSENT_ROWS } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { CompileUnit } from '../../../types/compileUnit';
import { addOccurrence } from './addOccurrence';
import { createListReader } from './bindAbsentRows/createListReader';
import { createRowsSelector } from './bindAbsentRows/createRowsSelector';
import type { AbsentScope } from './bindAbsentRows/types/absentScope';

/**
 * Bind what each list shows of the rows that are not there yet. A condition around a row is asked as it stands. One that the row
 * states itself is asked too when it reads nothing of the row, and leaves its piece out when it does.
 * @param units - Every unit, after the rules of all are bound. A graph gains the facts of its lists, and an occurrence that
 *   holds them for each list where a condition can change them.
 * @param context - The occurrence of the context in the root unit.
 */
export function bindAbsentRows(
  units: readonly CompileUnit[],
  context: number,
): void {
  const [rows, regions] = [new Map(), new Map()];
  const [written, returns] = [new Map(), new Map()];
  for (const unit of units)
    for (const list of listLists(unit)) 
      bindRows(unit, list, context, {
        rows: { known: new Map(), constants: rows },
        regions: { known: new Map(), constants: regions },
        written,
        returns,
      });
}

const listLists = ({ places = [] }: CompileUnit): ReadonlySet<number> =>
  new Set(
    places.flatMap(({ id, position }) => (position === undefined ? [] : id)),
  );

/** Bind the rows of one list. */
function bindRows(
  unit: CompileUnit,
  list: number,
  context: number,
  scope: AbsentScope,
): void {
  const { graph, holders } = unit;
  const { consumed, reader } = createListReader(unit, list, context);
  const select = createRowsSelector(unit, list, reader, scope);
  const rows = (graph.absentRows ??= new Map());
  if (!consumed.length) {
    rows.set(list, select([]));
    return;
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
