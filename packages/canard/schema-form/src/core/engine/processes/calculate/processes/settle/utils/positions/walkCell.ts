import type { FormReading } from '../../../../structures/state/types/formReading';
import { takeStep } from './walkCell/takeStep';

/** The way of a position cell through the occurrences of a form, as far as they exist. */
export interface CellWalk {
  /** The places the way passes, each with the step taken from it; the last one has the first step nothing stands for. */
  readonly way: readonly number[];
  /** The steps of the whole address. */
  readonly path: readonly (string | number)[];
}

/**
 * Follow the address of a position cell through the occurrences of a form.
 * @param form - The form; reads the rows of its lists.
 * @param cell - A position cell.
 * @returns The way.
 */
export function walkCell(form: FormReading, cell: number): CellWalk {
  const { start, path } = form.template[cell].position[form.local[cell]]!;
  const way = [form.instanceMap[cell][start]];
  for (const step of path) {
    const next = takeStep(form, way[way.length - 1], step);
    if (next === undefined) break;
    way.push(next);
  }
  return { way, path };
}
