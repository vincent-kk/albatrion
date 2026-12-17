import type { MountServices } from '../../../../structures/contract/types/formInput';
import type { Form } from '../../../../structures/state/types/form';
import type { Graph } from '../../../../structures/graph/types/graph';
import type { Instrument } from '../../../../structures/state/types/instrument';
import { truncateJournal } from '../../utils/journal/truncateJournal';
import { allocateForm } from './allocateForm';
import { load } from './inputs/load';
import { publishSolved } from './publishSolved';

/**
 * Mount a form: its first operation is a load of the supplied data, run through `load` on the state before the first
 * operation (`allocateForm`), as any other first operation runs through its own path; every formula, flag and gate
 * evaluates, and the root appears with every admitted field. Then publishes the solved state.
 * @param graph - A finalized graph (`finalize` has run on it).
 * @param initial - The load data as the caller supplied it, copied on entry here.
 * @param context - The context values by context name; a name left out reads `undefined`.
 * @param instrument - Check counters a differential script reads; absent in normal use (no counter on the path).
 * @param manual - Whether automatic writes (formulas, defaults, injections) are held off for this first load, through
 *   `form.manual` as `load` holds them (MODEL 339-341).
 * @param guard - The mount's optional validator condition service.
 * @param onAllocate - Attach the form before its load invokes the callback guard.
 * @returns The mounted form; its first operation is committed, with `form.error` set when the load hit a budget
 * error. Listeners do not exist yet, so none is called.
 */
export function createForm(
  graph: Graph,
  initial: unknown,
  context: Readonly<Record<string, unknown>> | undefined,
  instrument?: Instrument,
  manual = false,
  guard?: MountServices['guard'],
  onAllocate?: (form: Form) => void,
): Form {
  const form = allocateForm(graph, context, instrument, guard);
  onAllocate?.(form);
  load(form, initial, manual);
  if (!form.firstSolveCheckpoint) truncateJournal(form, 0, 0);
  form.loading = false;
  form.protectedSlots.clear();
  form.initialHeld.fill(false);
  form.changed.length = 0;
  publishSolved(form);
  form.supplied.clear();
  return form;
}
