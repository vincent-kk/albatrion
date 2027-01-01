import type { AbsentRows } from '../../../contract/types/calculator';
import type { FormReading } from '../../types/formReading';
import { isAbsentRows } from './isAbsentRows';

/**
 * Read what a list shows of the rows that are not there yet.
 * @param state - The settled form.
 * @param id - The occurrence of the list.
 * @returns Undefined for a field without declared rows.
 */
export function readAbsentRows(
  state: Pick<FormReading, 'template' | 'local' | 'instanceMap' | 'solved'>,
  id: number,
): AbsentRows | undefined {
  const rows = state.template[id].absentRows?.get(state.local[id]);
  if (typeof rows !== 'number') return rows;
  const held = state.solved[state.instanceMap[id][rows]];
  return isAbsentRows(held) ? held : undefined;
}
