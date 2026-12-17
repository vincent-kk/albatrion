import type { Form } from '../../../../../structures/state/types/form';
import { admitInstance } from '../admitInstance';
import { journalWrite } from '../../journal/journalWrite';

/**
 * Admit a field that has just turned live at its address, recording its appearance when it was not live at operation
 * entry (MODEL 245, defaults: a field appears when its instance was absent at operation entry).
 * @param form - The mounted form. On appearance journals and stamps `appearedAt` and records default candidates; admits the
 * instance through `admitInstance`. Does nothing when `on` is false.
 * @param id - The field's occurrence id, after `recordFlip`.
 * @param on - The field's new liveness.
 * @returns Whether the field appears.
 */
export function admitLive(form: Form, id: number, on: boolean): boolean {
  const appears = on && !form.wasLive[id];
  if (on) {
    if (appears) {
      journalWrite(form, form.appearedAt, id, form.appearedAt[id]);
      form.appearedAt[id] = form.operation;
      if (form.template[id].defaultFields?.has(form.local[id])) form.appeared.push(id);
    }
    admitInstance(form, id);
  }
  return appears;
}
