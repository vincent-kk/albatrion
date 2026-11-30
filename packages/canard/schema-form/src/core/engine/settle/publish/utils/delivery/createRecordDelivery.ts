import type { FieldNodeRecord, SettlementScratch } from '../../../../record';
import type { FieldNodeWriteKind, WriteOption } from '../../../../types/value';
import type { SettlementContext } from '../../../types/settlement';

/**
 * Open only the publication and delivery workspace for an operation.
 * @param target - Caller target on the mounted public tree
 * @param kind - Input origin for warnings and delivery
 * @param option - Original call options
 * @param scratch - Reserved containers shared with the edge
 * @returns No gate or legacy derivation registration is opened by delivery
 */
export function createRecordDelivery<Self extends FieldNodeRecord<Self>>(
  target: Self,
  kind: FieldNodeWriteKind,
  option: WriteOption,
  scratch: SettlementScratch<Self>,
): SettlementContext<Self> {
  const root = target.rootNode;
  return {
    ...scratch,
    root,
    target,
    kind,
    option,
    previousOutputValue: root.__outputValue__,
    previousContext: root.runtime.context,
    source: undefined,
    writeOrigins: undefined,
    hasGates: false,
    virtualReferenceIndex: null,
    isAutomaticWriteSuppressed: false,
    pendingExitScratch: scratch,
    isInTransition: false,
    isAutomatic: false,
    hasAutomaticChanged: false,
    registrationEpoch: 0,
  };
}
