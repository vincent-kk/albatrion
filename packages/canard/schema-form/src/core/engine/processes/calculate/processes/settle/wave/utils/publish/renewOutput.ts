import type { State } from '../../../../../structures/state/types/state';
import { buildOutput } from '../../../../../structures/state/utils/readings/buildOutput';
import { isSameOutput } from '../../../../../structures/state/utils/values/isSameOutput';
import { journalWrite } from '../../../utils/journal/journalWrite';
import { exposeOutput } from '../../../utils/outputs/exposeOutput';
import { isSameTwin } from '../../../utils/outputs/isSameTwin';
import { repairOutput } from '../../../utils/outputs/repairOutput';

/**
 * Bring the output of a container that rules or handlers read up to date, and give them a new object when it differs. It is
 * compared with the engine's own copy of what they read last. The copy and the object change together, so either reader
 * can go on where the other one stopped.
 * @param state - The state; journals `solved`.
 * @param id - An object or array occurrence.
 * @param children - The occurrences it has to be repaired for (`repairOutput`); null builds it in full.
 * @returns Whether the output changed, or is an object of the rules' own for the first time.
 */
export function renewOutput(
  state: State,
  id: number,
  children: Iterable<number> | null,
): boolean {
  const { solved } = state;
  // A container that left without a reader showed nothing since, whatever its copy still holds.
  const before = solved[id] === undefined ? null : state.solvedTwin[id];
  const isPatched = repairOutput(state, id, children, 'solvedTwin');
  if (!(isPatched ?? differs(state, id, before))) return false;
  journalWrite(state, 'solved', id);
  solved[id] = exposeOutput(state, id, 'solvedTwin');
  return true;
}
/** Tell whether a container built in full differs from its former copy, or from what was read last where it had none. */
function differs(
  state: State,
  id: number,
  before: State['solvedTwin'][number],
): boolean {
  const now = state.solvedTwin[id];
  if (before !== null)
    return now === null || !isSameTwin(state, id, before, now, 'solvedTwin');
  // Until something reads a container, `solved` is the object a consumer holds.
  if (state.solved[id] === state.published[id]) return true;
  // No copy stands for null, for a stored Date and for nothing at all.
  const output = now ?? (state.live[id] ? buildOutput(state, id) : undefined);
  return !isSameOutput(state.solved[id], output);
}
