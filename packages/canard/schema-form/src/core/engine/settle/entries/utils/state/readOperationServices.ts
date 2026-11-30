import type { FieldNodeRecord } from '../../../../record';
import type { ExitResolver } from '../../../types/commit';
import type { OperationServices } from '../../../types/settlementState';
import type { SettlementRecord } from '../../../utils/modelState/SettlementRecord';

/**
 * Read the current form defaults and registered resolvers for one operation.
 * @param root - Mounted record with the current binding settings.
 * @param record - Public lifetime identities that bind each resolver to its instance.
 * @returns Options and resolvers in registration order; the commit installs them in the state.
 */
export function readOperationServices<Self extends FieldNodeRecord<Self>>(
  root: Self,
  record: SettlementRecord,
): OperationServices {
  const { runtime } = root;
  const resolvers: ExitResolver[] = [];
  for (const [node, registered] of runtime.inactiveListeners ?? []) {
    if (node === null || typeof node !== 'object') continue;
    const instance = record.instances.get(node);
    if (instance === undefined) continue;
    for (const resolver of registered) resolvers.push({ instance, resolver });
  }
  return {
    resolvers,
    disableAutomaticWrites: runtime.disableAutomaticWrites === true,
    unsetOnInactive: runtime.unsetOnInactive === true,
  };
}
