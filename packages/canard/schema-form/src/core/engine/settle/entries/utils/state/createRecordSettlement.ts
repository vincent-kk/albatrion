import type { FieldNodeRecord } from '../../../../record';
import { readFieldNodeGuard } from '../../../../validation';
import { createSettlementState } from '../../../operation';
import type { ModelValue } from '../../../types/modelData';
import { SettlementRecord } from '../../../utils/modelState/SettlementRecord';
import { CYCLIC_INPUT } from '../../../utils/writes/copyCallerInput';

/**
 * Bind one root's authored configuration and predicate provider to settlement.
 * @param root - Form root with immutable schema analysis and an optional validator
 * @param snapshot - Already copied initial snapshot for this store
 * @returns Source storage for the root and its lifetime allocator
 */
export function createRecordSettlement<Self extends FieldNodeRecord<Self>>(
  root: Self,
  snapshot: ModelValue,
): SettlementRecord {
  const runtime = root.runtime;
  return new SettlementRecord(
    createSettlementState(runtime.blueprint, {
      disableAutomaticWrites: runtime.disableAutomaticWrites === true,
      unsetOnInactive: runtime.unsetOnInactive === true,
      context: runtime.context ?? {},
      loadSnapshot: snapshot === CYCLIC_INPUT ? undefined : snapshot,
      ...(runtime.validator !== undefined && {
        predicate: (_condition, value, gate) => {
          const result: unknown = readFieldNodeGuard(runtime, gate)?.(value);
          if (result !== undefined && typeof result !== 'boolean')
            throw new TypeError(
              `Guard at ${gate.schemaPath} did not return a boolean`,
            );
          return result;
        },
      }),
    }),
  );
}
