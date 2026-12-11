import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';
import { readFormattedPointerSegment } from '@/schema-form/helpers/jsonPointer';

import type { FieldNodeRecord, Publication } from '../../../../../record';
import type { Report } from '../../../../types/engineContract/operationOutcome';
import { appendPublicationFailure } from '../../delivery/appendPublicationFailure';

/**
 * Deliver a budget report as the publication's BUDGET_EXCEEDED failure at the call's target (definition table R19:
 * `exceededBudget`, `iterations`, cause `budget`): its members are the participants' addresses, its declarations the
 * participants, and for a loop each participant also names its rule's kind (the last segment of its authored address).
 * @param report - A budget report.
 * @param delivery - The publication being assembled.
 */
export function publishBudgetFailure<Self extends FieldNodeRecord<Self>>(report: Extract<Report, { kind: 'budget' }>, delivery: Publication<Self>): void {
  const { participants, phase, cause } = report;
  const path = delivery.target.path;
  const named = participants.map(({ path: at, schemaPath }) => ({ kind: readFormattedPointerSegment(schemaPath, -1) ?? '', path: at, schemaPath }));
  const details = { path, phase, cause, members: phase === 'materialize' ? participants : participants.map(({ path: at }) => ({ path: at })),
    declarations: participants, ...(cause === 'loop' && { participants: named }) };
  appendPublicationFailure(delivery, new SchemaFormError(FormErrorCode.BudgetExceeded, `Settlement budget exceeded at ${path}`, details), 'budget');
  delivery.exceededBudget = phase;
  if (report.iterations !== undefined) delivery.iterations = report.iterations;
}
