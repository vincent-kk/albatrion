import type { PositionAddress } from '../../../../../structures/graph/types/graph';
import type { State } from '../../../../../structures/state/types/state';

/** Where a position cell leads now. */
export interface CellResolution {
  /** The occurrence each level ends at, -1 from the first level that ends nowhere. */
  readonly chain: readonly number[];
  /** Each array the cell passes, with the position it reads there. */
  readonly passed: readonly (readonly [array: number, position: number])[];
  /** The array whose trimmed output holds the target; -1 when the cell reads no such output. */
  readonly trimmed: number;
}

/**
 * Follow the address of a position cell from its first array.
 * @param state - The settled form; read only.
 * @param map - The instance of the cell.
 * @param address - The compiled address.
 * @returns The place of every level.
 */
export function resolveCell(
  state: State,
  map: readonly number[],
  address: PositionAddress,
): CellResolution {
  const chain: number[] = [];
  const passed: [number, number][] = [];
  let at = map[address.array]!;
  for (const [level, position] of address.positions.entries()) {
    if (at >= 0) passed.push([at, position]);
    const row = at < 0 ? undefined : state.items[at]?.[position];
    at = row === undefined ? -1 : descend(state, row, address.steps[level]!);
    chain.push(at);
  }
  const holder = [map[address.array]!, ...chain].at(-2)!;
  return { chain, passed, trimmed: address.trims ? holder : -1 };
}

/** Go down the declared names below a row. */
function descend(state: State, row: number, names: readonly string[]): number {
  const { childByKey } = state.template[row]!;
  let local = state.local[row]!;
  for (const name of names)
    local = local < 0 ? -1 : (childByKey[local]?.get(name)?.[0] ?? -1);
  return local < 0 ? -1 : state.instanceMap[row]![local]!;
}
