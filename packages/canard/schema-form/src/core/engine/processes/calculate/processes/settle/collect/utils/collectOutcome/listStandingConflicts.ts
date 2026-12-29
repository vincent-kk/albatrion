import type { OperationScope } from '../../../../../structures/state/types/operationScope';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { State } from '../../../../../structures/state/types/state';

/**
 * List the addresses whose field was in a type conflict before the operation and lost its lifetime in it. A field that comes back
 * there under another type of node, or whose row moved into another template, is the same field, so its conflict stands.
 * @param engineState - The readings before the operation, which still hold the ended lifetimes.
 * @param state - The core state after the operation.
 * @param departures - The ended lifetimes.
 * @returns The address slots.
 */
export function listStandingConflicts(
  { readings, idOf }: EngineState,
  { slot }: State,
  departures: OperationScope['departures'],
): ReadonlySet<number> {
  return new Set(
    departures
      .filter(({ ref }) => readings.get(ref)?.hasTypeConflict)
      .map(({ ref }) => slot[idOf.get(ref)!]),
  );
}
