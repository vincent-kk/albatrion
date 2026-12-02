import type {
  FieldNodeInputLifetime,
  FieldNodeRecord,
} from '../../../../record';
import { FieldNodeWriteKind } from '../../../../types/value';
import { operation } from '../../../operation';
import { publishRecordOutcome } from '../../../publish';
import type {
  SettlementInput,
  SettlementOutcome,
} from '../../../types/operation';
import { copyCallerInput } from '../../../utils/writes/copyCallerInput';
import { attachRecordSettlement } from '../state/attachRecordSettlement';
import { readOperationServices } from '../state/readOperationServices';

/**
 * Run a normalized operation and publish its outcome on the active chain.
 * @param node - Live caller target holding the mounted root
 * @param input - Value or shape request, or a load carrying raw caller data
 * @param kind - Caller origin carried by delivery
 * @param lifetime - Mounted input associated with an input-origin write
 * @returns Synchronous outcome before the edge drains its chain
 */
export function runRecordOperation<Self extends FieldNodeRecord<Self>>(
  node: Self,
  input: SettlementInput<unknown>,
  kind: FieldNodeWriteKind,
  lifetime?: FieldNodeInputLifetime,
): SettlementOutcome {
  const root = node.rootNode;
  const normalized =
    input.kind === 'load'
      ? {
          ...input,
          value: copyCallerInput(input.value, root.runtime.blueprint.root),
        }
      : input;
  const record = attachRecordSettlement(
    root,
    normalized.kind === 'load' ? normalized : undefined,
  );
  const { state } = record;
  const { baseline, diagnostic, loadSnapshot, originalLayout } = state;
  const outcome = operation(
    state,
    normalized,
    readOperationServices(root, record),
    kind === FieldNodeWriteKind.Input,
  );
  if (
    outcome.kind === 'settled' &&
    (outcome.memberEffects || outcome.refusedValuePaths?.length)
  )
    publishRecordOutcome(
      node,
      state,
      record.instances,
      { baseline, diagnostic, loadSnapshot, originalLayout },
      outcome,
      kind,
      normalized,
      lifetime,
    );
  return outcome;
}
