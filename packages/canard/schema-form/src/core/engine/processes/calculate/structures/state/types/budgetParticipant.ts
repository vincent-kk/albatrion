import type { Report } from '../../contract/types/operationOutcome';

/** The authored coordinate held at a rule's attachment. */
export type BudgetDeclaration = Pick<BudgetParticipant, 'schemaPath' | 'kind'>;

/** A budget participant has a declaration kind even when its report does not display it. */
type ContractParticipant = Extract<
  Report,
  { kind: 'budget' }
>['participants'][number];
export type BudgetParticipant = ContractParticipant &
  Required<Pick<ContractParticipant, 'kind'>>;
