import type { Kind } from '../../../../../structures/contract/types/graphInput';

/**
 * Intersect two kind lists in the order of the established list; `number` and `integer` meet in `integer`.
 * @param established - The kinds established so far
 * @param stated - The kinds a contribution states
 * @returns The kinds in both, without repeats
 */
export function intersectKinds(established: readonly Kind[], stated: readonly Kind[]): Kind[] {
  const result: Kind[] = [];
  for (const kind of established) {
    const met = stated.includes(kind) ? kind
      : (kind === 'number' && stated.includes('integer')) || (kind === 'integer' && stated.includes('number')) ? 'integer' : undefined;
    if (met && !result.includes(met)) result.push(met);
  }
  return result;
}
