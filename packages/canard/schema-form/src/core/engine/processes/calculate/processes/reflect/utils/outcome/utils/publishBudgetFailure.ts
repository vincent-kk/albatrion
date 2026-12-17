import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';
import {
  BUDGET_CAUSE_LOOP,
  BUDGET_PHASE_MATERIALIZE,
  OPERATION_REPORT_BUDGET,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import type { FieldNodeRecord, Publication } from '../../../../../../../structures/record';
import type { Report } from '../../../../../structures/contract/types/operationOutcome';
import { appendPublicationFailure } from '../../delivery/appendPublicationFailure';

/**
 * Deliver a budget report as the publication's BUDGET_EXCEEDED failure at the call's target (`exceededBudget`,
 * `iterations`, cause `budget`): its members are the participants' addresses, its declarations the
 * participants, and for a loop each participant also names its rule's kind.
 * @param report - A budget report.
 * @param delivery - The publication being assembled.
 */
export function publishBudgetFailure<Self extends FieldNodeRecord<Self>>(report: Extract<Report, { kind: 'budget' }>, delivery: Publication<Self>): void {
  const { participants, phase, cause } = report;
  const path = delivery.target.path;
  const declarations = participants.map(({ kind, ...declaration }) => declaration);
  const details = { path, phase, cause, members: phase === BUDGET_PHASE_MATERIALIZE ? declarations : declarations.map(({ path: at }) => ({ path: at })),
    declarations, ...(cause === BUDGET_CAUSE_LOOP && {
      participants: participants.map(({ kind, path: at, schemaPath }) => ({ kind, path: at, schemaPath })),
    }) };
  appendPublicationFailure(delivery, new SchemaFormError(FormErrorCode.BudgetExceeded, `Settlement budget exceeded at ${path}`, details), OPERATION_REPORT_BUDGET);
  delivery.exceededBudget = phase;
  if (report.iterations !== undefined) delivery.iterations = report.iterations;
}
