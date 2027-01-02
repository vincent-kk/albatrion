
import type { CompileUnit } from '../../../types/compileUnit';
import { bindRows } from './bindAbsentRows/bindRows';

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

/** List the lists of a unit that declare a row, and those with a tuple, whose places can all be without a schema. */
const listLists = ({
  places = [],
  graph: { prefix },
}: CompileUnit): ReadonlySet<number> => {
  const lists = new Set(
    places.flatMap(({ id, position }) => (position === undefined ? [] : id)),
  );
  prefix.forEach((rows, id) => {
    if (rows) lists.add(id);
  });
  return lists;
};
