import type { FieldNodeRecord } from '../../../record';
import type { FieldNodeWriteKind } from '../../../types/value';
import type { SettlementInput, SettlementOutcome } from '../../types/operation';
import type { SettlementState } from '../../types/settlementState';
import type { WriteRange } from '../../types/writeRange';
import { attachRecordSettlement } from './attachRecordSettlement';
import { publishRecordOutcome } from './publishRecordOutcome';
import { syncRecordInteraction } from './syncRecordInteraction';

/**
 * Run a normalized operation and publish its outcome on the active chain.
 * @param node - Live caller target holding the mounted root
 * @param input - Value, shape or load request for the root operation
 * @param kind - Caller origin carried by delivery
 * @param execute - Settlement entry selected by the root
 * @param coverage - Composed caller layer's delivery origins, when present
 * @returns Synchronous outcome before the edge drains its chain
 */
export function runRecordOperation<Self extends FieldNodeRecord<Self>>(
  node: Self,
  input: SettlementInput,
  kind: FieldNodeWriteKind,
  execute: (
    state: SettlementState,
    input: SettlementInput,
  ) => SettlementOutcome,
  coverage?: readonly WriteRange[],
): SettlementOutcome {
  const root = node.rootNode;
  const record = attachRecordSettlement(root, execute, input.kind === 'load');
  const { state } = record;
  syncRecordInteraction(root, state);
  const previous = state.diagnostic ?? state.baseline;
  const outcome = execute(state, input);
  if (outcome.kind === 'settled')
    publishRecordOutcome(
      node,
      record,
      previous,
      outcome,
      kind,
      input,
      coverage,
    );
  return outcome;
}
