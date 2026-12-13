// Frozen for judge W from src/core/engine/settle/utils/writes/isEqualWrite.ts at 544b08ba1.
import type { ModelValue } from '@/schema-form/core/engine/settle/types/modelData';
import { sameModelValue } from '../readings/sameModelValue';

/**
 * Decide whether a proposal leaves the addressed source untouched.
 * @param working - Working output at the address, including earlier writes
 * @param proposal - Value of the write after virtual expansion and merge
 * @param isMisfit - Whether the live target rejects its working source
 * @returns Whether the write is dropped as equal
 */
export function isEqualWrite(
  working: ModelValue,
  proposal: ModelValue,
  isMisfit: boolean,
): boolean {
  return !isMisfit && sameModelValue(working, proposal);
}
