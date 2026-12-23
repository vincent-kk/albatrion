import type { FormReading } from '../../../../../structures/state/types/formReading';

/**
 * Read the value at a position an expression addresses: what the output places for the cell's target.
 * @param form - The form as it is read.
 * @param cell - A position cell.
 * @returns The value; undefined when the address does not resolve or its first array is not live.
 */
export function readCell(form: FormReading, cell: number): unknown {
  const address = form.template[cell].position[form.local[cell]]!;
  const target = form.chain[cell]?.[address.positions.length - 1] ?? -1;
  const isReachable =
    target >= 0 && form.live[form.instanceMap[cell][address.array]];
  return isReachable ? form.placeChild[target](form, target) : undefined;
}
