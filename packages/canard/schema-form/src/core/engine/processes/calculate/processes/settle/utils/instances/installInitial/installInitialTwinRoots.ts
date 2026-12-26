import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import type { OriginalPolicy } from '../types/originalPolicy';

/**
 * Initialize all layouts of an item whose instance starts at its representative occurrence.
 * @param state - The mounted state and the newly loaded source.
 * @param id - The item occurrence.
 * @param value - Its supplied portion.
 * @param originals - What the items below do with their original data.
 * @param install - The ordinary initialization for each layout.
 */
export function installInitialTwinRoots(
  state: State,
  id: number,
  value: unknown,
  originals: OriginalPolicy,
  install: (
    state: State,
    field: number,
    value: unknown,
    originals: OriginalPolicy,
  ) => void,
): void {
  const map = state.instanceMap[id];
  if (id !== map[0] || state.kind[state.parent[id]] !== ARRAY) return;
  for (const twin of state.template[id].twinsAfter[0] ?? [])
    install(state, map[twin], value, originals);
}
