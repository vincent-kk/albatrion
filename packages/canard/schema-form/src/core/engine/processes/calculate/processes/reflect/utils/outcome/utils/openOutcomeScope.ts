import {
  OPERATION_KIND_LOAD,
  OPERATION_KIND_RESET,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/operation';

import { OUTCOME_BOUNDARY_NONE } from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import type { FieldNodeInputLifetime, FieldNodeRecord } from '../../../../../../../structures/record';
import { recordInputEmission } from '../../../../../../../structures/record';
import type { FieldNodeWriteKind } from '../../../../../../../foundations/types/value';
import type { Calculator, OperationInput } from '../../../../../structures/contract/types/calculator';
import type { SettledOutcome } from '../../../../../structures/contract/types/operationOutcome';
import type { OutcomeScope } from '../../../types/outcomeScope';
import { createRecordDelivery } from '../../delivery/createRecordDelivery';

/**
 * Open the publication of one settled outcome (phase P0): the input emission (`SettledOutcome.emission`) is recorded
 * before the delivery is created, and a load or a reset that took effect makes the target a load scope of the delivery; a
 * discarded one loaded nothing.
 * @param target - The record the call addressed.
 * @param engine - The root's engine, at the outcome's boundary.
 * @param input - The operation the outcome answers.
 * @param outcome - The settled outcome.
 * @param binding - The root's records by lifetime.
 * @param kind - The call's write kind.
 * @param lifetime - The input lifetime of an input-origin write or update.
 * @returns The scope every step of the table reads.
 */
export function openOutcomeScope<Self extends FieldNodeRecord<Self>>(target: Self, engine: Calculator, input: OperationInput, outcome: SettledOutcome,
  binding: OutcomeScope<Self>['binding'], kind: FieldNodeWriteKind, lifetime: FieldNodeInputLifetime | undefined): OutcomeScope<Self> {
  if (outcome.emission) recordInputEmission(target, outcome.emission.value, lifetime);
  const delivery = createRecordDelivery(target, kind);
  if ((input.kind === OPERATION_KIND_LOAD || input.kind === OPERATION_KIND_RESET) && outcome.boundary !== OUTCOME_BOUNDARY_NONE) delivery.loadScopes.add(target);
  return { target, engine, input, outcome, binding, kind, lifetime, delivery, retired: new Map(), published: { nodes: [], readings: [], relinked: [] }, commitNumber: 0 };
}
