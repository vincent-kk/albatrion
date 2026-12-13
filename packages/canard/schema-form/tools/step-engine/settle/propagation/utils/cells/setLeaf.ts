import type { Form } from '../../types/form';
import { enqueueReaders } from '../queue/enqueueReaders';
import { markRuleTouched } from '../queue/markRuleTouched';
import { isSameFact } from '../values/isSameFact';
import { listChanged } from './listChanged';
import { markChanged } from './markChanged';
import { journalWrite } from '../journal/journalWrite';

/**
 * Set a live leaf field's solved value, journaled; a value `isSameFact` as the current one changes nothing.
 * @param form - The form; writes `solved`, and may mark the rule field touched, list the leaf, queue its
 *   container and queue its readers.
 * @param id - A live leaf occurrence id.
 * @param value - The new solved value, already copied on entry. When the value seen at the field's path in the
 *   output is unchanged, the write is quiet: it only reaches the commit and queues no reader.
 */
export function setLeaf(form: Form, id: number, value: unknown) {
  if (isSameFact(form.solved[id], value)) return;
  // Readers consume the value at the path; a local change that leaves it equal reaches only the commit.
  const readView = form.readView[id];
  const quiet = isSameFact(readView(form, id, form.solved[id]), readView(form, id, value));
  journalWrite(form, form.solved, id, form.solved[id]);
  form.solved[id] = value;
  const template = form.tmpl[id];
  const local = form.local[id];
  if (template.inject[local] !== null || template.injectionRules?.has(local)) markRuleTouched(form, id);
  if (quiet) {
    if (form.instrument) form.instrument.quietChanges++;
    listChanged(form, id);
    return;
  }
  markChanged(form, id);
  enqueueReaders(form, id);
}
