import type { InstanceId } from '../../types/address';
import type { FieldReading } from '../../types/solvedState';
import type { LoadProtection, StrategyOpening } from '../../types/sourceState';
import type { PreorderContributors } from '../utils/projection/candidate/rows/PreorderContributors';
import type { AttachmentRecipes } from '../utils/view/collectAttachments';

/** Working directories produced by the full solved-view traversal. */
export interface SolvedContributors {
  readonly types: PreorderContributors<FieldReading['types']>;
  readonly strategies: PreorderContributors<FieldReading['strategy']>;
  readonly terminal: PreorderContributors<NonNullable<FieldReading['terminalSource']>>;
  readonly loads: PreorderContributors<LoadProtection>;
  readonly openings: PreorderContributors<StrategyOpening>;
  readonly paths: PreorderContributors<InstanceId>;
  readonly attachments: PreorderContributors<AttachmentRecipes>;
}

/** Directories whose preceding contents also serve a successor Solve. */
export type PredecessorContributors = Pick<SolvedContributors, 'terminal' | 'attachments'>;
