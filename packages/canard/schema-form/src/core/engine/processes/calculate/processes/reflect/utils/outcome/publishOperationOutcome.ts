import {
  OPERATION_REPORT_VALUE_REFUSED,
  OUTCOME_BOUNDARY_NONE,
  OUTCOME_KIND_SETTLED,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import type { FieldNodeInputLifetime, FieldNodeRecord } from '../../../../../../structures/record';
import type { FieldNodeWriteKind } from '../../../../../../foundations/types/value';
import type { FormEngine, OperationInput } from '../../../../structures/contract/types/formEngine';
import type { OperationOutcome } from '../../../../structures/contract/types/operationOutcome';
import type { RecordBinding } from '../../../../structures/binding/types/recordBinding';
import { OUTCOME_STEPS, UNCHANGED_OUTCOME_STEPS } from './constants/outcomeSteps';
import { openOutcomeScope } from './utils/openOutcomeScope';

/**
 * Publish one operation outcome onto the records of a root, reading only the contract: the scope is opened (P0, the
 * input emission), then the rows of a step table run in order, one row per outcome list (`constants/outcomeSteps.ts`).
 * A boundary `none` whose reports are only refused values takes the table that delivers those reports and flushes the
 * settlement events without committing; any other settled outcome takes the full table.
 * @param target - The record the call addressed (the root for a load or a context change).
 * @param engine - The root's engine, at the outcome's boundary.
 * @param input - The operation the outcome answers.
 * @param outcome - The outcome.
 * @param binding - The root's records by lifetime.
 * @param kind - The call's write kind.
 * @param lifetime - The input lifetime of an input-origin write or update.
 * @throws The operation's unclaimed failures; Error for an outcome kind outside the compiled scope
 */
export function publishOperationOutcome<Self extends FieldNodeRecord<Self>>(target: Self, engine: FormEngine, input: OperationInput, outcome: OperationOutcome, binding: RecordBinding<Self>, kind: FieldNodeWriteKind, lifetime?: FieldNodeInputLifetime): void {
  if (outcome.kind !== OUTCOME_KIND_SETTLED) throw new Error(`unsupported: outcome ${outcome.kind}`);
  const scope = openOutcomeScope(target, engine, input, outcome, binding, kind, lifetime);
  const isUnchanged = outcome.boundary === OUTCOME_BOUNDARY_NONE && outcome.reports.every(({ kind: report }) => report === OPERATION_REPORT_VALUE_REFUSED);
  for (const step of isUnchanged ? UNCHANGED_OUTCOME_STEPS : OUTCOME_STEPS) step.publish(scope);
}
