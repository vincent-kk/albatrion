import {
  CELL,
  GATE,
  LEAF,
  SELECTION,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { FormReading } from '../../../../../../structures/state/types/formReading';
import type { State } from '../../../../../../structures/state/types/state';
import { buildOutput } from '../../../../../../structures/state/utils/readings/buildOutput';
import { isSameOutput } from '../../../../../../structures/state/utils/values/isSameOutput';
import { drainOutputs } from '../../publish/drainOutputs';
import { readCell } from '../../publish/readCell';
import type { FirstForm } from '../readFirstForm';
import type { Layout } from './listFirstLayout';
import { listReaders } from './listReaders';

/**
 * Read the form through another layout. Fields take the value they would show, the containers and positions some
 * expression reads follow, and the conditions that see a difference join `heap`.
 * @param state - The published state; only its queue of conditions changes.
 * @param layout - Where the layout differs from the one of the state.
 * @returns A copy of the state for that reading and the conditions queued for it.
 */
export function projectLayout(state: State, layout: Layout): FirstForm {
  const live = state.live.slice();
  const solved = state.solved.slice();
  // A plain copy keeps the shape of the state, so the readers that take both stay fast.
  const view: FormReading = { ...state, live, solved };
  const changed = new Set<number>();
  for (const [id, shown] of layout) {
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
    if (state.kind[id] === LEAF)
      solved[id] = live[id]
        ? state.readAccepted[id](view, id, state.stored[state.slot[id]])
        : undefined;
    const at = state.kind[id] === LEAF ? state.parent[id] : id;
    if (at >= 0 && state.template[at].produced[state.local[at]])
      containers.add(at);
  }
  drainOutputs(state, containers, (id) => {
    const next = live[id] ? buildOutput(view, id) : undefined;
    if (isSameOutput(solved[id], next)) return false;
    solved[id] = next;
    changed.add(id);
    return true;
  });
  const readers = new Set<number>();
  // Reading a position adds the position to the set, whose readers are then visited too.
  for (const id of changed)
    for (const reader of listReaders(state, id)) {
      const kind = state.kind[reader];
      if (kind === GATE || kind === SELECTION) readers.add(reader);
      if (kind !== CELL) continue;
      solved[reader] = readCell(view, reader);
      changed.add(reader);
    }
  const showDecision = (id: number) => void (solved[id] = state.solved[id]);
  return { view, readers, showDecision };
}
