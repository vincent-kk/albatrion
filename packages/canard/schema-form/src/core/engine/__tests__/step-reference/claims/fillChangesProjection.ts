import { atOrBelow } from '../atOrBelow';
import { same } from '../same';
import type { TraceEvent } from '../traceTypes';
import type { Reading, Result } from '../types';
import { overlaps } from './overlaps';
import { reaches } from './reaches';

/**
 * Witness an empty field feeding a changed gate or the composition of its container.
 * @param path - Address whose output changed despite retaining its input source.
 * @param fills - Exact empty paths that received values.
 * @param original - Commit supplying the input and its previous view.
 * @param reload - Reload supplying the changed view.
 * @param trace - Evaluated Solve reads and projection-affecting gates.
 * @returns Whether a fill reached the changed view through an allowed relation.
 */
export function fillChangesProjection(
  path: string,
  fills: readonly string[],
  original: Result,
  reload: Result,
  trace: readonly TraceEvent[],
): boolean {
  if (fills.some((fill) => fill !== path && atOrBelow(path, fill))) return true;
  const solves = trace.filter((event) => event.kind === 'solve');
  const influences = solves.flatMap((event) => event.influences);
  return solves.some((event) =>
    event.gateInfluences.some(
      ({ from, to }) =>
        overlaps(path, to) &&
        !same(view(original.readings.get(to)), view(reload.readings.get(to))) &&
        !same(
          original.readings.get(from)?.output,
          reload.readings.get(from)?.output,
        ) &&
        fills.some((fill) => reaches(fill, from, influences)),
    ),
  );
}

/**
 * Observe only a field's projection controls.
 * @param reading - Field observation before or after reloading.
 * @returns Liveness, interpreted kind selection and supported output filters.
 */
function view(reading: Reading | undefined) {
  return [
    reading?.isLive,
    reading?.types,
    reading?.omitEmpty,
    reading?.omitTrailingEmpty,
  ];
}
