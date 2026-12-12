import type { Form } from '../../types/form';
import { markSource } from './markSource';
import { journalWrite } from '../journal/journalWrite';

/**
 * Set a slot's stored source, journaled, keeping its first-touch value for the operation.
 * @param form - The form; writes `stored` and the source-touch lists.
 * @param at - An address slot.
 * @param value - The source to store, already copied on entry.
 */
export function setStored(form: Form, at: number, value: unknown) {
  const before = form.stored[at];
  if (!Object.is(before, value)) journalWrite(form, form.stored, at, before);
  markSource(form, at);
  form.stored[at] = value;
}
