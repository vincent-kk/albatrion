import type { Form } from '../../../../../structures/state/types/form';
import { truncateJournal } from '../../../utils/journal/truncateJournal';
import { restoreDiagnosticContainers } from './restoreDiagnosticContainers';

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
  form.readingCandidates?.clear();
  form.exitAtBase?.clear();
  form.error = null;
  form.reportSources = undefined;
  form.recursiveInputRefusal = undefined;
  if (form.graph.injectionFacts || form.graph.hasRecursiveLayout) {
    form.injections = {
      ledger: { owners: new Map(), groups: new Map() }, ancestry: new Map(), births: new Set(),
      dirty: new Set(), output: new Map(), arrays: new Set(form.restoredArrays), loadedContainers: new Map(), loadScope: new Set(), applied: [], failures: undefined, warnings: undefined, touchPaths: undefined,
    };
  }
  truncateJournal(form, 0, 0);
  form.restoredArrays = undefined;
  if (form.diagnosticOutputs) restoreDiagnosticContainers(form);
}
