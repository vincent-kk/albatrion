import type {
  PredecessorContributors,
  SolvedContributors,
} from '../../../types/solvedContributors';
import { PreorderContributors } from '../../projection/candidate/rows/PreorderContributors';

/**
 * Start the complete preorder traversal with empty visible prefixes.
 * @param previous - Terminal and attachment directories used by the successor Solve
 * @returns Working directories for the selected layout and its publication
 */
export function createViewContributors(
  previous?: PredecessorContributors,
): SolvedContributors {
  return {
    types: new PreorderContributors(),
    strategies: new PreorderContributors(),
    terminal: new PreorderContributors(previous?.terminal),
    loads: new PreorderContributors(),
    openings: new PreorderContributors(),
    paths: new PreorderContributors(),
    attachments: new PreorderContributors(previous?.attachments),
  };
}
