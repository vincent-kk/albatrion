import { operation } from '../../../operation';
import type { FieldNodeRecord } from '../../../../record';
import type { FieldNodeWriteKind } from '../../../../types/value';
import type { SettlementInput, SettlementOutcome } from '../../../types/operation';
import { attachRecordSettlement } from '../state/attachRecordSettlement';
import { publishRecordOutcome } from '../../../publish';
import { readOperationServices } from '../state/readOperationServices';

/**
 * Run a normalized operation and publish its outcome on the active chain.
 * @param node - Live caller target holding the mounted root
 * @param input - Value, shape or load request for the root operation
 * @param kind - Caller origin carried by delivery
 * @returns Synchronous outcome before the edge drains its chain
 */
export function runRecordOperation<Self extends FieldNodeRecord<Self>>(
  node: Self,
  input: SettlementInput,
  kind: FieldNodeWriteKind,
): SettlementOutcome {
  const root = node.rootNode;
  const record = attachRecordSettlement(root);
  const { state } = record;
  const previous = state.diagnostic ?? state.baseline;
  const previousSnapshot = state.loadSnapshot;
  const outcome = operation(state, input, readOperationServices(root, record));
  if (outcome.kind === 'settled')
    publishRecordOutcome(
      node,
      state,
      record.instances,
      previous,
      outcome,
      kind,
      input,
      previousSnapshot,
    );
  return outcome;
}
