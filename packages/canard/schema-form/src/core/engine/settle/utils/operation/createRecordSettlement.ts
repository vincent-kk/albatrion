import { blueprint } from '../../../blueprint';
import type { FieldNodeRecord } from '../../../record';
import { readFieldNodeGuard } from '../../../validation';
import { SettlementRecord } from './SettlementRecord';
import { createSettlementState } from './createSettlementState';

/**
 * Bind one root's authored configuration and predicate provider to settlement.
 * @param root - Form root with immutable schema analysis and an optional validator
 * @returns Source storage for the root and its lifetime allocator
 */
export function createRecordSettlement<Self extends FieldNodeRecord<Self>>(
  root: Self,
): SettlementRecord {
  const runtime = root.runtime;
  const { schema, isAtomic, isTerminal } = runtime.blueprint;
  const analysis = blueprint(schema, {
    isAtomic,
    isTerminal,
    deferRecursiveShape: true,
    bindUnionChildren: true,
  });
  return new SettlementRecord(
    createSettlementState(analysis, {
      disableAutomaticWrites: runtime.disableAutomaticWrites === true,
      unsetOnInactive: runtime.unsetOnInactive === true,
      predicate: (_condition, value, gate) => {
        const result: unknown = readFieldNodeGuard(runtime, gate)?.(value);
        if (result !== undefined && typeof result !== 'boolean')
          throw new TypeError(
            `Guard at ${gate.schemaPath} did not return a boolean`,
          );
        return result;
      },
    }),
  );
}
