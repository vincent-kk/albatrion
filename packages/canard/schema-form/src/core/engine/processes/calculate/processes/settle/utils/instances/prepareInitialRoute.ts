import { OBJECT } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { setWorkingContainerRoute } from '../cells/setWorkingContainerRoute';
import { readInstallKind } from '../../../../structures/state/utils/readings/readInstallKind';
import { retireUnionItems } from './retireUnionItems';

/**
 * Prepare the incoming source's branch before loading its portions (MODEL 84, 387).
 * @param state - The working state.
 * @param id - The occurrence receiving the load portion.
 * @param value - The input portion.
 * @returns The route that receives the load.
 */
export function prepareInitialRoute(state: State, id: number, value: unknown): number {
  const kind = readInstallKind(state.template[id], state.local[id], value);
  if (state.kind[id] !== kind) {
    if (kind === OBJECT) retireUnionItems(state, id);
    setWorkingContainerRoute(state, id, kind);
  }
  return kind;
}
