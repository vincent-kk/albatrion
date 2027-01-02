import { LEAF } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import type { WorkList } from '../../../../../../structures/state/types/workList';
import { buildOutput } from '../../../../../../structures/state/utils/readings/buildOutput';
import { isSelectedFacts } from '../../../../../../structures/state/utils/selections/isSelectedFacts';
import { isSameOutput } from '../../../../../../structures/state/utils/values/isSameOutput';
import { SHOWN_TYPE } from '../../../../constants/shownType';
import { holdListing } from '../../../../utils/cells/holdListing';
import { journalCall } from '../../../../utils/journal/journalCall';
import { OccurrenceList } from '../../../../utils/lists/OccurrenceList';
import { isOutputRead } from '../../../../utils/outputs/isOutputRead';
import { listUnreadContainers } from '../../../../utils/outputs/listUnreadContainers';
import { listReadPlaces } from '../../../../utils/positions/listReadPlaces';
import { walkCell } from '../../../../utils/positions/walkCell';
import { drainOutputs } from '../../publish/drainOutputs';
import { readCell } from '../../publish/readCell';
import { enqueueChangedReaders } from '../../snapshot/enqueueChangedReaders';
import type { Layout } from './listFirstLayout';
import { divideShown } from './projectLayout/divideShown';

/**
 * Read the form through another layout. Fields take the value they would show, the containers and positions some
 * expression reads follow, and the readers that see a difference join their queues. A reader that sees none here read
 * the same value when the installed input was published.
 * @param state - The published state; only its snapshot and its queues change.
 * @param layout - Where the layout differs from the one of the state.
 */
export function projectLayout(state: State, layout: Layout): void {
  const { snapshot } = state;
  const { live, ownRows, solved, stored } = snapshot;
  const { cellQueue, coveredEntries } = state.work;
  const cover = (id: number) => {
    if (!coveredEntries.has(id))
      coveredEntries.set(id, {
        isLive: live[id],
        solved: solved[id],
        ownRow: ownRows[id],
        source: stored[id],
      });
  };
  const changed = new Set<number>();
  for (const [id, shown] of layout) {
    cover(id);
    if (typeof shown === 'boolean') live[id] = shown;
    else solved[id] = shown;
    if (!isSelectedFacts(shown)) {
      changed.add(id);
      continue;
    }
    const map = state.instanceMap[id];
    const { twins } = state.template[id].selections!.get(state.local[id])!;
    for (const twin of twins) changed.add(map[twin]);
    // A value that waits at the row for its owner is the field's as well, and a declaration in effect makes it that. What only the list
    // has stays in sight until a field shows there.
    const slot = state.slot[map[twins[0]]];
    if (shown.selections.length === 0 || ownRows[slot] === undefined) continue;
    const isShown = (twin: number) => layout.get(map[twin]) ?? live[map[twin]];
    if (stored[slot] === undefined && !twins.some(isShown)) continue;
    cover(slot);
    ownRows[slot] = undefined;
  }
  const containers: WorkList = new OccurrenceList();
  // An object that arrived has the names of its hidden fields as keys, until the step divides it.
  const holders = new Set<number>();
  for (const id of changed) if (live[id]) holders.add(state.parent[id]);
  for (const id of holders) {
    const own = id < 0 ? undefined : divideShown(state, id);
    if (!own) continue;
    cover(state.slot[id]);
    // The snapshot lists its keys where the state does, and only the wave ends this source.
    journalCall(state, holdListing(state, state.slot[id]));
    stored[state.slot[id]] = own;
    if (isOutputRead(state, id)) containers.add(id);
  }
  for (const id of changed) {
    cover(id);
    const slot = state.slot[id];
    const isLeaf = state.kind[id] === LEAF;
    if (isLeaf)
      solved[id] = live[id]
        ? state.readAccepted[id](snapshot, id, stored[slot])
        : undefined;
    const at = isLeaf ? state.parent[id] : id;
    if (isOutputRead(state, at)) containers.add(at);
    // Past an address of several types a cell can go on here to a place nobody has read, so nobody keeps its output.
    for (const cell of state.watch[slot]?.get(SHOWN_TYPE) ?? [])
      for (const place of listReadPlaces(state, cell, walkCell(snapshot, cell).way))
        for (const container of listUnreadContainers(state, place)) containers.add(container);
  }
  drainOutputs(state, containers, (id) => {
    const next = live[id] ? buildOutput(snapshot, id) : undefined;
    if (isSameOutput(solved[id], next)) return false;
    cover(id);
    solved[id] = next;
    return true;
  });
  enqueueChangedReaders(state, coveredEntries.keys());
  const cells: number[] = [];
  const project = (_: State, cell: number) => {
    cells.push(cell);
    cover(cell);
    solved[cell] = readCell(snapshot, cell);
  };
  cellQueue.showEach(state, project, undefined);
  enqueueChangedReaders(state, cells);
}
