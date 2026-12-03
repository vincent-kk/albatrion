import { readFieldNodeRuntime } from '@/schema-form/__tests__/helpers/readFieldNodeRuntime';
import type { FieldNode } from '@/schema-form/core/surface';

import { SettlementRecord } from '../../settle/utils/modelState/SettlementRecord';

/**
 * Read the mounted engine's typed settlement record without deriving reference state.
 * @param root - A field whose root has already settled.
 * @returns The live settlement record.
 */
export function readEngineSettlement(root: FieldNode): SettlementRecord {
  const record = readFieldNodeRuntime(root).settlementState;
  if (!(record instanceof SettlementRecord))
    throw new Error('Expected a mounted settlement record');
  return record;
}
