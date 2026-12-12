import type { Form } from '../../../types/form';
import { truncateJournal } from '../../../utils/journal/truncateJournal';

/**
 * Begin an operation (MODEL 98:"The operation also holds working memory that expires at its boundary"): count the
 * operation and the revision, and empty the previous operation's commit list, supplied slots, budget error and
 * journal. Every input that runs an operation calls it once, before its first install.
 * @param form - The mounted form; `operation` and `revision` grow by one; `changed`, `supplied`, `error` and
 * the journal are emptied.
 */
export function beginOperation(form: Form): void {
  form.operation++;
  form.revision++;
  form.changed.length = 0;
  form.supplied.clear();
  form.error = null;
  truncateJournal(form, 0, 0);
}
