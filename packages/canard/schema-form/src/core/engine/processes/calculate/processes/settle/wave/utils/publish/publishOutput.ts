import type { State } from '../../../../../structures/state/types/state';
import { buildOutput } from '../../../../../structures/state/utils/readings/buildOutput';
import { isSameOutput } from '../../../../../structures/state/utils/values/isSameOutput';
import { journalWrite } from '../../../utils/journal/journalWrite';
import { exposeOutput } from '../../../utils/outputs/exposeOutput';
import { isSameTwin } from '../../../utils/outputs/isSameTwin';
import { queueOutput } from '../../../utils/outputs/queueOutput';
import { repairOutput } from '../../../utils/outputs/repairOutput';

/**
 * Bring a container's output up to date for the rules that read it, and give them a new object when it differs. It is
 * compared with the engine's own copy of what they read last.
 * @param state - The state; journals `solved`, and notes a change for the container around this one.
 * @param id - An object or array occurrence some expression reads, or one inside such a container.
 * @returns Whether the output changed.
 */
export function publishOutput(state: State, id: number): boolean {
  const { solved, parent, work } = state;
  // A container that left without a reader showed nothing since, whatever its copy still holds.
  const before = solved[id] === undefined ? null : state.twin[id];
  const isPatched = repairOutput(state, id, work.changedPlaces.get(id) ?? null);
  if (!(isPatched ?? differs(state, id, before))) return false;
  journalWrite(state, 'solved', id);
  solved[id] = exposeOutput(state, id);
  if (parent[id] >= 0) queueOutput(state, parent[id], id);
  if (state.instrument) state.instrument.producedChanges++;
  return true;
}
/** Tell whether a container built in full differs from its former copy, or from what the rules read where it had none. */
function differs(
  state: State,
  id: number,
  before: State['twin'][number],
): boolean {
  const now = state.twin[id];
  if (before !== null)
    return now === null || !isSameTwin(state, id, before, now);
  const output = now ?? (state.live[id] ? buildOutput(state, id) : undefined);
  return !isSameOutput(state.solved[id], output);
}
