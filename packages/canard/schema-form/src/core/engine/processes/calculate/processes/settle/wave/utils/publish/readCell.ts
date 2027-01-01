import type { FormReading } from '../../../../../structures/state/types/formReading';
import { readKeyPath } from '../../../../../structures/state/utils/readings/readKeyPath';
import { walkCell } from '../../../utils/positions/walkCell';
import { isTrimmed } from './readCell/isTrimmed';
import { readPlace } from './readCell/readPlace';

/**
 * Read the value at a position an expression addresses, as the form shows it: the address is followed through the fields
 * and rows that exist, and what is left of it inside the value that shows there.
 * @param form - The form as it is read.
 * @param cell - A position cell.
 * @returns The value; undefined where the form shows none. Whether a row stands there for a cell that asks that.
 */
export function readCell(form: FormReading, cell: number): unknown {
  const { way, path } = walkCell(form, cell);
  const { isTrimmable, isRowQuestion } =
    form.template[cell].position[form.local[cell]]!;
  if (isRowQuestion) return way.length > path.length;
  // The output of a list leaves out its empty end, whoever has the rows.
  if (isTrimmable && isTrimmed(form, way[path.length - 1], path[path.length - 1]))
    return undefined;
  const at = way[way.length - 1];
  const rest = path.slice(way.length - 1);
  return readKeyPath(readPlace(form, at, rest), rest);
}
