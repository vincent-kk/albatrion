import type { Form } from '../../../../structures/state/types/form';
import { enqueue } from '../queue/enqueue';
import { markAncestorRules } from '../queue/markAncestorRules';
import { listChanged } from './listChanged';
import { journalWrite } from '../journal/journalWrite';

/**
 * Record that an occurrence's read value changed in this revision: list it for the commit and let its produced
 * container (itself or its parent) rebuild at its rank.
 * @param form - The form; stamps `changedAt` (journaled) and may queue the occurrence or its parent.
 * @param id - A live occurrence id whose value was just written.
 */
export function markChanged(form: Form, id: number) {
  form.injections?.dirty.add(id);
  if (form.graph.hasContainerInjections) markAncestorRules(form, id);
  listChanged(form, id);
  // A produced container's output is decided at its rank; its readers see a change only if it differs.
  if (form.template[id].produced[form.local[id]]) {
    enqueue(form, id);
    return;
  }
  if (form.changedAt[id] !== form.revision) {
    journalWrite(form, form.changedAt, id, form.changedAt[id]);
    form.changedAt[id] = form.revision;
  }
  const up = form.parent[id];
  if (up >= 0 && form.template[up].produced[form.local[up]]) enqueue(form, up);
}
