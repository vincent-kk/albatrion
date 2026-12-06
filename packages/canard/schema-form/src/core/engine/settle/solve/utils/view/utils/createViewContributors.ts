import type { SolvedContributors } from '../../../types/solvedContributors';
import { PreorderContributors } from '../../projection/candidate/rows/PreorderContributors';

/**
 * Start the complete preorder traversal with empty visible prefixes.
 * @param previous - Directories still available from the selected predecessor
 * @param paths - Current prefix of visited and forwarded path claims
 * @returns Working directories for the selected layout and its publication
 */
export function createViewContributors(
  previous?: Partial<SolvedContributors>,
  paths: SolvedContributors['paths'] = new PreorderContributors(),
): SolvedContributors {
  return {
    types: new PreorderContributors(previous?.types),
    strategies: new PreorderContributors(previous?.strategies),
    terminal: new PreorderContributors(previous?.terminal),
    loads: new PreorderContributors(previous?.loads),
    openings: new PreorderContributors(),
    paths,
    attachments: new PreorderContributors(previous?.attachments, false, true),
  };
}
