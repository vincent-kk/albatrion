import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import type { FieldNodeRecord } from '../../../record';
import type { SettlementState } from '../../types/settlementState';
import type { FieldReading } from '../../types/solvedState';
import { isModelValue } from './isModelValue';

/**
 * Adopt the observation from the public records at the end of an unmigrated entry.
 * @param state - Bindings built from the same entry's kept sources
 * @param root - Public record whose latest commit supplied those sources
 * @param records - Active public records by canonical address
 */
export function captureRecordBaseline<Self extends FieldNodeRecord<Self>>(
  state: SettlementState,
  root: Self,
  records: ReadonlyMap<string, Self>,
): void {
  const published = state.diagnostic ?? state.baseline;
  const output = root.__outputValue__;
  if (!isModelValue(output)) return;
  const fields = new Map<number, FieldReading>();
  for (const [instance, reading] of published.fields) {
    const node = records.get(joinPointer(reading.path.map(String)));
    if (!node || !node.isActive || node.isDetached) continue;
    const value = node.__value__;
    const ownOutput = node.__outputValue__;
    if (!isModelValue(value) || !isModelValue(ownOutput)) continue;
    fields.set(instance, {
      ...reading,
      value,
      localOutput: ownOutput,
      context: { ...reading.context, rootValue: output },
    });
  }
  state.baseline = { fields, output, context: state.context };
  state.diagnostic = undefined;
}
