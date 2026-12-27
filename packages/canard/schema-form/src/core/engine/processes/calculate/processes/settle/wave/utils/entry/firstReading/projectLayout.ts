import {
  CELL,
  GATE,
  LEAF,
  SELECTION,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { buildOutput } from '../../../../../../structures/state/utils/readings/buildOutput';
import { isSameOutput } from '../../../../../../structures/state/utils/values/isSameOutput';
import { enqueue } from '../../../../utils/queue/enqueue';
import { drainOutputs } from '../../publish/drainOutputs';
import { readCell } from '../../publish/readCell';
import type { Layout } from './listFirstLayout';
import { listReaders } from './listReaders';

/**
 * Read the form through another layout. Fields take the value they would show, the containers and positions some
 * expression reads follow, and the conditions that see a difference join `heap`.
 * @param state - The published state; only its snapshot and its queue of conditions change.
 * @param layout - Where the layout differs from the one of the state.
 */
export function projectLayout(state: State, layout: Layout): void {
  const { snapshot } = state;
  const { live, solved, stored } = snapshot;
  const { coveredEntries } = state.work;
  const cover = (id: number) => {
    if (!coveredEntries.has(id)) coveredEntries.set(id, [live[id], solved[id]]);
  };
  const changed = new Set<number>();
  for (const [id, shown] of layout) {
    cover(id);
    if (typeof shown === 'boolean') live[id] = shown;
    else solved[id] = shown;
    if (state.kind[id] !== SELECTION) changed.add(id);
    else
      for (const twin of state.template[id].selections!.get(state.local[id])!
        .twins)
        changed.add(state.instanceMap[id][twin]);
  }
  const containers = new Set<number>();
  for (const id of changed) {
    cover(id);
    const slot = state.slot[id];
    // Without a field the list places what it has there itself, also where one is about to show.
    const isListed = !live[id] && snapshot.ownRows[slot] === true;
    if (isListed) solved[id] = stored[slot];
    else if (state.kind[id] === LEAF)
      solved[id] = live[id]
        ? state.readAccepted[id](snapshot, id, stored[slot])
        : undefined;
    const at = isListed || state.kind[id] === LEAF ? state.parent[id] : id;
    if (at >= 0 && state.template[at].produced[state.local[at]])
      containers.add(at);
  }
  drainOutputs(state, containers, (id) => {
    const next = live[id] ? buildOutput(snapshot, id) : undefined;
    if (isSameOutput(solved[id], next)) return false;
    cover(id);
    solved[id] = next;
    changed.add(id);
    return true;
  });
  // Reading a position adds the position to the set, whose readers are then visited too.
  for (const id of changed)
    for (const reader of listReaders(state, id)) {
      const kind = state.kind[reader];
      if (kind === GATE || kind === SELECTION) enqueue(state, reader);
      if (kind !== CELL) continue;
      cover(reader);
      solved[reader] = readCell(snapshot, reader);
      changed.add(reader);
    }
}
