import { isArray } from '@winglet/common-utils/filter';

import { ARRAY } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { FormReading } from '../../../../../../structures/state/types/formReading';
import { projectOutput } from '../../../../../../structures/state/utils/readings/projectOutput';
import { findLiveTwin } from '../../../../../../structures/state/utils/selections/findLiveTwin';

/**
 * Tell whether a list that shows leaves a position out of its output.
 * @param form - The form.
 * @param id - An address that can be such a list; undefined where the way of the cell ends before it.
 * @param step - The last step of the address.
 * @returns Whether the output ends before the position. False for a name, and where no list shows.
 */
export function isTrimmed(
  form: FormReading,
  id: number | undefined,
  step: string | number,
): boolean {
  if (id === undefined || typeof step !== 'number') return false;
  const list = findLiveTwin(form, id);
  if (list < 0 || form.kind[list] !== ARRAY) return false;
  const output = projectOutput(form, list, form.solved[list]);
  return !isArray(output) || step >= output.length;
}
