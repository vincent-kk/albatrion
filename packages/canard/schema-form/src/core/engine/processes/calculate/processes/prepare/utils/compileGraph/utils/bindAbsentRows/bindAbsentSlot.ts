import type {
  SlotReader,
  SlotStandings,
} from '../../../../../../structures/graph/types/graphAdmission';
import type { GateCoordinate } from '../../../../../../structures/graph/types/selection';
import { readOnce } from './readOnce';
import type { Guard, ReadStanding } from './types/rowReader';

/**
 * Bind where the declarations of an address stand in a row that is not there, by the ways that are open in it.
 * @param reader - Walks the ways of the address.
 * @param readGuard - Reads a condition of the row as a declaration needs it.
 * @param readStanding - Reads where a declaration around the address stands in the row, by its occurrence.
 */
export function bindAbsentSlot(
  { guards, around, walk }: SlotReader,
  readGuard: (gate: GateCoordinate) => Guard,
  readStanding: (occurrence: number) => ReadStanding,
): (facts: readonly unknown[]) => SlotStandings {
  // What a place consumes is known before the first selection.
  const held = new Map(guards.map((gate) => [gate, readGuard(gate)]));
  const standings = new Map(around.map((at) => [at, readStanding(at)]));
  return readOnce((facts) =>
    walk(
      (gate) => held.get(gate)!(facts),
      (at) => standings.get(at)!(facts),
    ),
  );
}
