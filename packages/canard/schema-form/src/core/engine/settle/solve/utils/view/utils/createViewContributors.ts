import type { SolvedContributors } from '../../../types/solvedContributors';
import { PreorderContributors } from '../../projection/candidate/rows/PreorderContributors';

/**
 * Start the complete preorder traversal with empty visible prefixes.
 * @param previous - Directories still available from the selected predecessor
 * @param paths - Current prefix of visited and forwarded path claims
 * @param isLoadDetached - Whether type and strategy collection can only begin after the traversal's
 *   entry, so their editors start empty and read the predecessor only for intervals they forward
 * @returns Working directories for the selected layout and its publication
 */
export function createViewContributors(
  previous?: Partial<SolvedContributors>,
  paths: SolvedContributors['paths'] = new PreorderContributors(),
  isLoadDetached = false,
): SolvedContributors {
  return {
    types: new PreorderContributors(previous?.types, false, isLoadDetached),
    strategies: new PreorderContributors(previous?.strategies, false, isLoadDetached),
    terminal: new PreorderContributors(previous?.terminal),
    loads: new PreorderContributors(previous?.loads),
    openings: new PreorderContributors(),
    paths,
    attachments: new PreorderContributors(previous?.attachments),
  };
}
