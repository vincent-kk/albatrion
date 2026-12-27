import {
  LEAF,
  SELECTION,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { buildOutput } from '../../../../../../structures/state/utils/readings/buildOutput';
import { isSameOutput } from '../../../../../../structures/state/utils/values/isSameOutput';
import { readPortion } from '../../../../utils/install/shiftTemplates/readPortion';
import { drainOutputs } from '../../publish/drainOutputs';
import { readCell } from '../../publish/readCell';
import { enqueueChangedReaders } from '../../snapshot/enqueueChangedReaders';
import type { Layout } from './listFirstLayout';

/**
 * Read the form through another layout. Fields take the value they would show, the containers and positions some
 * expression reads follow, and the readers that see a difference join their queues. A reader that sees none here read
 * the same value when the installed input was published.
 * @param state - The published state; only its snapshot and its queues change.
 * @param layout - Where the layout differs from the one of the state.
 */
export function projectLayout(state: State, layout: Layout): void {
  const { snapshot } = state;
  const { live, solved, stored } = snapshot;
  const { cellQueue, coveredEntries } = state.work;
  const cover = (id: number) => {
    if (!coveredEntries.has(id))
      coveredEntries.set(id, { live: live[id], solved: solved[id] });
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
    if (live[id] && snapshot.ownRows[slot]) {
      cover(slot);
      showField(state, slot);
    }
    const isLeaf = state.kind[id] === LEAF;
    if (isLeaf)
      solved[id] = live[id]
        ? state.readAccepted[id](snapshot, id, stored[slot])
        : undefined;
    const at = isLeaf ? state.parent[id] : id;
    if (at >= 0 && state.template[at].produced[state.local[at]])
      containers.add(at);
  }
  drainOutputs(state, containers, (id) => {
    const next = live[id] ? buildOutput(snapshot, id) : undefined;
    if (isSameOutput(solved[id], next)) return false;
    cover(id);
    solved[id] = next;
    return true;
  });
  enqueueChangedReaders(state, coveredEntries.keys());
  for (const cell of cellQueue) {
    cover(cell);
    solved[cell] = readCell(snapshot, cell);
  }
  enqueueChangedReaders(state, cellQueue);
}
/** Let a field show where a list has a value itself: the field reads its own original, or nothing where none waits. */
function showField({ snapshot, unplaced, work }: State, slot: number): void {
  const listed = { value: snapshot.stored[slot] };
  work.coveredEntries.set(slot, { ...work.coveredEntries.get(slot)!, listed });
  const original = unplaced[slot];
  snapshot.stored[slot] = original && readPortion(original);
  snapshot.ownRows[slot] = undefined;
}
