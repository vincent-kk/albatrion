import { PointerOperator, readPointerSegment } from '@/schema-form/helpers/jsonPointer';

import type { BoundGate } from '../../../types/boundGate';
import type { ProjectedField } from '../../../types/projectedField';
import { findProjectedField } from '../../projection/findProjectedField';

/**
 * Find a compound argument whose identity belongs to the next canonical projection.
 * @param root - Projection supplying the argument
 * @param gate - Binding that selects the raw or published argument
 * @param pointer - Address supplied to the condition
 * @param value - Argument actually read at this cursor
 * @returns Whether a new cursor must observe a freshly allocated reference
 */
export function readsFreshGateValue(
  root: ProjectedField,
  gate: BoundGate | undefined,
  pointer: string,
  value: unknown,
): boolean {
  if (value === null || typeof value !== 'object' ||
    readPointerSegment(pointer, 0) === PointerOperator.Context)
    return false;
  if (gate?.readsStoredHost) return true;
  const field = findProjectedField(root, pointer);
  if (gate?.rawTarget === pointer)
    return field?.source.rawContainer === 'array' && field.isSuppliedByFormula !== true;
  return field?.strategy === 'branch';
}
