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
import { type FormCopy, copyForm } from './copyForm';
import type { Layout } from './listFirstLayout';
import { listReaders } from './listReaders';

/**
 * Read the form through another layout. Fields take the value they would show, the containers and positions some
 * expression reads follow, and the conditions that see a difference join `heap`.
 * @param state - The published state; only its queue of conditions changes.
 * @param layout - Where the layout differs from the one of the state.
 * @returns A copy of the form that shows the layout.
 */
export function projectLayout(state: State, layout: Layout): FormCopy {
  const form = copyForm(state);
  const { view, live, solved } = form;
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
  // Reading a position adds the position to the set, whose readers are then visited too.
  for (const id of changed)
    for (const reader of listReaders(state, id)) {
      const kind = state.kind[reader];
      if (kind === GATE || kind === SELECTION) enqueue(state, reader);
      if (kind !== CELL) continue;
      solved[reader] = readCell(view, reader);
      changed.add(reader);
    }
  return form;
}
