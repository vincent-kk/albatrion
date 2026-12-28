import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { PositionAddress } from '../../../../../structures/graph/types/positionAddress';
import type { State } from '../../../../../structures/state/types/state';

/** Where a position cell leads now. */
export interface CellResolution {
  /** Every place the address passes, from its start to the last one that exists. */
  readonly places: readonly number[];
  /** Each list the address reads a position of, with that position. */
  readonly watched: readonly (readonly [array: number, position: number])[];
  /** The slots whose change the cell has to learn of. */
  readonly read: readonly number[];
}

/**
 * Follow the address of a position cell from its start, one step at a time: a position leads to the row that stands
 * there, a name to the field some declaration of the place has under it. A list on the way says itself when another row
 * stands at a position. Any other change on the way that reaches the value at the end reaches the last place too, so
 * only that place is read as a value, and the list whose output can leave its row out.
 * @param state - The settled form; read only.
 * @param map - The instance of the cell.
 * @param address - The compiled address.
 * @returns The places.
 */
export function resolveCell(
  state: State,
  map: readonly number[],
  address: PositionAddress,
): CellResolution {
  const places = [map[address.start]!];
  const watched: [number, number][] = [];
  const read = new Set<number>();
  for (let index = 0; index < places.length; index++) {
    const at = places[index]!;
    const step = address.path[index];
    const next =
      step === undefined ? undefined : enter(state, at, step, watched);
    if (next !== undefined) places.push(next);
    if (
      next === undefined ||
      (address.trims && index === address.path.length - 1)
    )
      read.add(state.slot[at]!);
  }
  return { places, watched, read: [...read] };
}

/** The place one step below another, whatever type of it has the row or the name. */
function enter(
  state: State,
  at: number,
  step: string | number,
  watched: [number, number][],
): number | undefined {
  const map = state.instanceMap[at]!;
  const plan = state.selectionAt[at];
  const types = plan ? plan.twins.map((local) => map[local]!) : [at];
  const list = types.find((id) => state.kind[id] === ARRAY);
  if (list !== undefined && typeof step === 'number') {
    watched.push([state.slot[list]!, step]);
    const row = state.items[list]!.slice(0, state.members[list])[step];
    if (row !== undefined) return row;
  }
  const names = types
    .filter((id) => id !== list)
    .flatMap((id) => [
      ...(
        state.contentTemplate[id].childByKey[state.contentLocal[id]]
          ?.get(String(step))
          ?.slice(0, 1) ?? []
      ).map((local) => state.contentMap[id][local]!),
    ]);
  return names[0];
}
