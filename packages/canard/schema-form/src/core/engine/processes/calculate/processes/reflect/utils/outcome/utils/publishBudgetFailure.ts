import { OPERATION_REPORT_BUDGET } from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';
import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';

import type {
  FieldNodeRecord,
  Publication,
} from '../../../../../../../structures/record';
import type { Report } from '../../../../../structures/contract/types/operationOutcome';
import { appendPublicationFailure } from '../../delivery/appendPublicationFailure';

/**
 * Deliver a budget report as the publication's BUDGET_EXCEEDED failure at the call's target (`exceededBudget`,
 * `iterations`, cause `budget`): its members are the participants' addresses, its declarations add the authored
 * address of each rule and its participants add the rule's kind.
 * @param report - A budget report.
 * @param delivery - The publication being assembled.
 */
export function publishBudgetFailure<Self extends FieldNodeRecord<Self>>(
  report: Extract<Report, { kind: 'budget' }>,
  delivery: Publication<Self>,
): void {
  const { participants, phase, cause } = report;
  const path = delivery.target.path;
  const details = {
    path,
    phase,
    cause,
    members: participants.map(({ path: at }) => ({ path: at })),
    declarations: participants.map(({ path: at, schemaPath }) => ({
      path: at,
      schemaPath,
    })),
    participants: participants.map(({ kind, path: at, schemaPath }) => ({
      kind,
      path: at,
      schemaPath,
    })),
  };
  appendPublicationFailure(
    delivery,
    new SchemaFormError(
      FormErrorCode.BudgetExceeded,
      `Settlement budget exceeded at ${path}`,
      details,
    ),
    OPERATION_REPORT_BUDGET,
  );
  delivery.exceededBudget = phase;
  if (report.iterations !== undefined) delivery.iterations = report.iterations;
}
