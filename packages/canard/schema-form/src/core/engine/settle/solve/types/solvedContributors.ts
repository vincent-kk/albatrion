import type { InstanceId } from '../../types/address';
import type { FieldReading } from '../../types/solvedState';
import type { LoadProtection, StrategyOpening } from '../../types/sourceState';
import type { PreorderContributors } from '../utils/projection/candidate/rows/PreorderContributors';
import type { AttachmentRecipes } from '../utils/view/collectAttachments';

/** What a visit records of a dormant non-virtual field: the facts no row or reading holds for it. */
export interface DormantOccurrence {
  /** The field's types, as the general run sets its load type. */
  readonly types: FieldReading['types'];
  /** Its slot strategy (readSlotStrategy of its source and the field's strategy), when it owns one. */
  readonly strategy: FieldReading['strategy'] | undefined;
}

/** Working directories produced by the full solved-view traversal. */
export interface SolvedContributors {
  /** Each visit to a dormant non-virtual field (rule P2); forwarded with every borrowed interval. */
  readonly dormant: PreorderContributors<DormantOccurrence>;
  readonly terminal: PreorderContributors<NonNullable<FieldReading['terminalSource']>>;
  readonly loads: PreorderContributors<LoadProtection>;
  readonly openings: PreorderContributors<StrategyOpening>;
  readonly paths: PreorderContributors<InstanceId>;
  readonly attachments: PreorderContributors<AttachmentRecipes>;
}

/** Directories whose preceding contents also serve a successor Solve. */
export type PredecessorContributors = Pick<SolvedContributors, 'terminal' | 'attachments'>;
