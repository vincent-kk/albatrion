import type { State } from '../../../../../structures/state/types/state';
import { clearJournal } from '../../../utils/journal/clearJournal';

/**
 * Begin an operation, whose working memory ends with it: count the operation, the revision and the observation, and empty the previous
 * operation's commit list and journal. Every input that runs an operation calls it once, before its first install.
 * @param state - The mounted state.
 */
export function beginOperation(state: State): void {
  state.operation++;
  state.revision++;
  state.observation++;
  // A rollback puts sources back without a mark.
  state.containerRevision++;
  state.changed.length = 0;
  state.readingCandidates?.clear();
  state.work.exceeded = undefined;
  state.reportSources = undefined;
  if (state.graph.injectionFacts || state.graph.hasRecursiveLayout) {
    state.injections = {
      dirty: new Set(),
      output: new Map(),
      arrays: new Set(),
      applied: [],
      failures: undefined,
      warnings: undefined,
      touchPaths: undefined,
    };
  }
  clearJournal(state);
}
