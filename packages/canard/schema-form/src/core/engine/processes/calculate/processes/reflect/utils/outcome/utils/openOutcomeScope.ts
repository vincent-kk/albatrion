import {
  OPERATION_KIND_LOAD,
  OPERATION_KIND_RESET,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/operation';

import type { FieldNodeInputLifetime, FieldNodeRecord } from '../../../../../../../structures/record';
import { recordInputEmission } from '../../../../../../../structures/record';
import type { FieldNodeWriteKind } from '../../../../../../../foundations/types/value';
import type { FormEngine, OperationInput } from '../../../../../structures/contract/types/formEngine';
import type { SettledOutcome } from '../../../../../structures/contract/types/operationOutcome';
import type { OutcomeScope } from '../../../types/outcomeScope';
import { createRecordDelivery } from '../../delivery/createRecordDelivery';

/**
 * Open the publication of one settled outcome (phase P0): the input emission (`SettledOutcome.emission`) is recorded
 * before the delivery is created, and a load or a reset makes the target a load scope of the delivery.
 * @param target - The record the call addressed.
 * @param engine - The root's engine, at the outcome's boundary.
 * @param input - The operation the outcome answers.
 * @param outcome - The settled outcome.
 * @param binding - The root's records by lifetime.
 * @param kind - The call's write kind.
 * @param lifetime - The input lifetime of an input-origin write or update.
 * @returns The scope every step of the table reads.
 */
export function openOutcomeScope<Self extends FieldNodeRecord<Self>>(target: Self, engine: FormEngine, input: OperationInput, outcome: SettledOutcome,
  binding: OutcomeScope<Self>['binding'], kind: FieldNodeWriteKind, lifetime: FieldNodeInputLifetime | undefined): OutcomeScope<Self> {
  if (outcome.emission) recordInputEmission(target, outcome.emission.value, lifetime);
  const delivery = createRecordDelivery(target, kind);
  if (input.kind === OPERATION_KIND_LOAD || input.kind === OPERATION_KIND_RESET) delivery.loadScopes.add(target);
  return { target, engine, input, outcome, binding, kind, lifetime, delivery, retired: [], published: { nodes: [], readings: [], relinked: [] }, commitNumber: 0 };
}
