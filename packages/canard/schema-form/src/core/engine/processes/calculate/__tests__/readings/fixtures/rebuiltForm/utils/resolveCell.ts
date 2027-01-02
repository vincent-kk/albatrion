import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { PositionAddress } from '../../../../../structures/graph/types/positionAddress';
import type { State } from '../../../../../structures/state/types/state';

/** Where a position cell leads now. */
export interface CellResolution {
  /** Every place the address passes, from its start to the last one that exists. */
  readonly places: readonly number[];
  /** Each list the address reads a position of, with that position, and -1 for each address of several types it passes. */
  readonly watched: readonly (readonly [array: number, position: number])[];
  /** The slots whose change the cell has to learn of. */
  readonly read: readonly number[];
}

/**
 * Follow the address of a position cell from its start, one step at a time: a position leads to the row that stands
 * there, a name to the field declared under it, both by the type that shows at the place. A list on the way says itself when
 * another row stands at a position, and a place of several types when another one shows. Any other change on the way that reaches the value at the end reaches the last place too, so
 * only that place is read as a value, and the list whose output can leave its row out. An address that asks whether a row stands at
 * its end reads no value: the lists on the way tell it.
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
      !address.isRowQuestion &&
      (next === undefined ||
        (address.isTrimmable && index === address.path.length - 1))
    )
      read.add(state.slot[at]!);
  }
  return { places, watched, read: [...read] };
}

/** The place one step below another, by the type that shows there. A hidden place leads on only while it has one type. */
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
  if (list !== undefined && typeof step === 'number')
    watched.push([state.slot[list]!, step]);
  if (types.length > 1) watched.push([state.slot[at]!, -1]);
  const holder =
    types.length > 1 ? types.find((id) => state.live[id]) : types[0];
  if (holder === undefined) return undefined;
  if (holder === list)
    return typeof step === 'number'
      ? state.items[list]!.slice(0, state.members[list])[step]
      : undefined;
  const [local] =
    state.contentTemplate[holder]!.childByKey[state.contentLocal[holder]!]
      ?.get(String(step)) ?? [];
  return local === undefined ? undefined : state.contentMap[holder]![local];
}
