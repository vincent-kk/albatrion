import type { TwinColumn } from '../../../../structures/state/types/formerOutput';
import type { State } from '../../../../structures/state/types/state';

/**
 * Read the outputs a column of twins belongs to.
 * @param state - The state.
 * @param column - `twin` or `solvedTwin`.
 * @returns The published outputs, or those rules and handlers read.
 */
export function readOutputColumn(
  state: State,
  column: TwinColumn,
): readonly unknown[] {
  return column === 'twin' ? state.published : state.solved;
}
