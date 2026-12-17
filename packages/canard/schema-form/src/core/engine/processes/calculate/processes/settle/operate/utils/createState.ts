import type { MountServices } from '../../../../structures/contract/types/graphInput';
import type { State } from '../../../../structures/state/types/state';
import type { Graph } from '../../../../structures/graph/types/graph';
import type { Instrument } from '../../../../structures/state/types/instrument';
import { truncateJournal } from '../../utils/journal/truncateJournal';
import { allocateState } from './allocateState';
import { load } from './inputs/load';
import { publishSolved } from './publishSolved';

/**
 * Mount the state: its first operation is a load of the supplied data, run through `load` on the state before the first
 * operation (`allocateState`), as any other first operation runs through its own path; every formula, flag and gate
 * evaluates, and the root appears with every admitted field. Then publishes the solved state.
 * @param graph - A finalized graph (`finalize` has run on it).
 * @param initial - The load data as the caller supplied it, copied on entry here.
 * @param context - The context values by context name; a name left out reads `undefined`.
 * @param instrument - Check counters a differential script reads; absent in normal use (no counter on the path).
 * @param manual - Whether automatic writes (formulas, defaults, injections) are held off for this first load, through
 *   `state.manual` as `load` holds them (MODEL 339-341).
 * @param guard - The mount's optional validator condition service.
 * @param onAllocate - Attach the state before its load invokes the callback guard.
 * @returns The mounted state; its first operation is committed, with `state.error` set when the load hit a budget
 * error. Listeners do not exist yet, so none is called.
 */
export function createState(
  graph: Graph,
  initial: unknown,
  context: Readonly<Record<string, unknown>> | undefined,
  instrument?: Instrument,
  manual = false,
  guard?: MountServices['guard'],
  onAllocate?: (state: State) => void,
): State {
  const state = allocateState(graph, context, instrument, guard);
  onAllocate?.(state);
  load(state, initial, manual);
  if (!state.firstSolveCheckpoint) truncateJournal(state, 0, 0);
  state.loading = false;
  state.protectedSlots.clear();
  state.initialHeld.fill(false);
  state.changed.length = 0;
  publishSolved(state);
  state.supplied.clear();
  return state;
}
