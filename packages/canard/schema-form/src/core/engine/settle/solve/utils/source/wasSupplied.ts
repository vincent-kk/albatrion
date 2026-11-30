import type { FieldPath } from '../../../types/address';
import type { SolveInput } from '../../../types/solve';
import { isWithinPath } from '../../../utils/operation/isWithinPath';

/**
 * Check whether an effective payload itself supplied this exact occurrence.
 * @param writes - Scopes and individual places of effective source writes
 * @param path - Occurrence whose shape might be materialized
 * @returns Whether the source writer already supplied its place without a declaration charge
 */
export const wasSupplied = (
  writes: SolveInput['provenance'],
  path: FieldPath,
): boolean =>
  writes.some(({ suppliedPaths }) =>
    suppliedPaths.some(
      (place) => place.length === path.length && isWithinPath(place, path),
    ),
  );
