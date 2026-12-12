import type { Form } from '../../types/form';
import type { Graph } from '../../types/graph';
import type { Instrument } from '../../types/instrument';
import { activate } from '../../utils/instances/activate';
import { instantiate } from '../../utils/instances/instantiate';
import { truncateJournal } from '../../utils/journal/truncateJournal';
import { relive } from '../../utils/presence/relive';
import { allocateFormLevelState } from './allocateForm/allocateFormLevelState';
import { allocateOccurrenceTable } from './allocateForm/allocateOccurrenceTable';

/**
 * Create the state before a form's first operation (MODEL 245, 289): no field is live in it and the store is empty;
 * the root instance is allocated with every formula, flag and gate queued, the context installed, and the root's
 * liveness decided at operation 0, so each live field's flip is judged against that empty baseline and appears in the
 * first operation, whatever its kind (`appearAgainstBaseline`). What it queues waits in `pending`, so the first
 * operation queues each occurrence once. Runs no operation and publishes nothing.
 * @param graph - A finalized graph (`finalize` has run on it).
 * @param context - The context values by context name; a name left out reads `undefined`.
 * @param instrument - Check counters a differential script reads; absent in normal use (no counter on the path).
 * @returns The form before its first operation.
 */
export function allocateForm(
  graph: Graph,
  context: Readonly<Record<string, unknown>> | undefined,
  instrument?: Instrument,
): Form {
  const form: Form = { graph, instrument, ...allocateOccurrenceTable(), ...allocateFormLevelState() };
  const map = instantiate(form, graph, null, -1, 0);
  for (const [name, slot] of graph.contextSlots)
    form.stored[slot] = form.solved[slot] = context?.[name];
  activate(form, graph, map);
  relive(form, 0);
  // What the allocation queued is reached and not yet verified: it joins the first operation's queue (MODEL 228).
  form.pending.push(...form.heap);
  form.heap.length = 0;
  truncateJournal(form, 0, 0);
  return form;
}
