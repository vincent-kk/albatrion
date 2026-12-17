import type { Form } from '../../../../structures/state/types/form';
import { markChanged } from './markChanged';
import { journalWrite } from '../journal/journalWrite';

/**
 * Record a change of a branch's working route so the next Solve sees its admissions (MODEL 84, 110).
 * @param form - The working form and its rollback journal.
 * @param id - The branch whose source is being installed.
 * @param kind - Its new working route.
 */
export function setWorkingContainerRoute(form: Form, id: number, kind: number): void {
  journalWrite(form, form.kind, id, form.kind[id]);
  form.kind[id] = kind;
  markChanged(form, id);
}
