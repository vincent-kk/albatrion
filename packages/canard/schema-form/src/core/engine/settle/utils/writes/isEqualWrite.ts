import type { ModelValue } from '../../types/modelData';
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
