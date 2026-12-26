import type { FormReading } from '../../../../../structures/state/types/formReading';
import { projectOutput } from '../../../../../structures/state/utils/readings/projectOutput';

/**
 * Read the value at a position an expression addresses: what the output places for the cell's target, and nothing where
 * the array trims the position from its output. A value the array itself holds there is read by conditions only.
 * @param form - The form as it is read.
 * @param cell - A position cell.
 * @returns The value; undefined when the address does not resolve or its first array is not live.
 */
export function readCell(form: FormReading, cell: number): unknown {
  const { array, positions, trims } =
    form.template[cell].position[form.local[cell]]!;
  const chain = form.chain[cell];
  const last = positions.length - 1;
  const target = chain?.[last] ?? -1;
  const first = form.instanceMap[cell][array];
  if (target < 0 || !form.live[first] || form.ownRows[form.slot[target]])
    return undefined;
  if (!trims) return form.placeChild[target](form, target);
  const holder = last === 0 ? first : chain![last - 1];
  const output = projectOutput(form, holder, form.solved[holder]);
  return Array.isArray(output) ? output[positions[last]] : undefined;
}
