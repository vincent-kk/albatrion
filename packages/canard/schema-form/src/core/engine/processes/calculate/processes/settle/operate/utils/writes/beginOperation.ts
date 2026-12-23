import type { State } from '../../../../../structures/state/types/state';
import { truncateJournal } from '../../../utils/journal/truncateJournal';

/**
 * Begin an operation, whose working memory ends with it: count the
 * operation and the revision, and empty the previous operation's commit list, supplied slots, budget error and
 * journal. Every input that runs an operation calls it once, before its first install.
 * @param state - The mounted state; `operation` and `revision` grow by one; `changed`, `supplied`, `error` and
 * the journal are emptied.
 */
export function beginOperation(state: State): void {
  state.operation++;
  state.revision++;
  state.changed.length = 0;
  state.supplied.clear();
  state.readingCandidates?.clear();
  state.error = null;
  state.reportSources = undefined;
  state.recursiveInputRefusal = undefined;
  if (state.graph.injectionFacts || state.graph.hasRecursiveLayout) {
    state.injections = {
      ledger: { owners: new Map(), groups: new Map() }, ancestry: new Map(), births: new Set(),
      dirty: new Set(), output: new Map(), arrays: new Set(), loadedContainers: new Map(), loadScope: new Set(), applied: [], failures: undefined, warnings: undefined, touchPaths: undefined,
    };
  }
  truncateJournal(state, 0, 0);
}
