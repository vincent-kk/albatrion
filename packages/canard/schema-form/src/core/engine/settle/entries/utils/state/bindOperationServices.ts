import type { FieldNodeRecord } from '../../../../record';
import type { ExitResolver } from '../../../types/commit';
import type { SettlementRecord } from '../../../utils/modelState/SettlementRecord';

/**
 * Bind the current form defaults and registered resolvers to an operation.
 * @param root - Mounted record with the current binding settings.
 * @param record - Semantic state and public lifetime identities.
 */
export function bindOperationServices<Self extends FieldNodeRecord<Self>>(
  root: Self,
  record: SettlementRecord,
): void {
  const { state } = record;
  const { runtime } = root;
  const resolvers: ExitResolver[] = [];
  for (const [node, registered] of runtime.inactiveListeners ?? []) {
    if (node === null || typeof node !== 'object') continue;
    const instance = record.instances.get(node);
    if (instance === undefined) continue;
    for (const resolver of registered) resolvers.push({ instance, resolver });
  }
  state.resolvers = resolvers;
  state.disableAutomaticWrites = runtime.disableAutomaticWrites === true;
  state.unsetOnInactive = runtime.unsetOnInactive === true;
}
