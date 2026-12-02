import { same } from './same';
import type { Value } from './types';

/**
 * Judge equality at the address shared by the proposal and working reading.
 * @param working - Solved output with any earlier writes overlaid.
 * @param proposal - Value to install after expansion and merge.
 * @param isMisfit - Whether the addressed field rejects its working source.
 * @returns Whether the write is equal and should be dropped.
 */
export function isEqualWrite(
  working: Value,
  proposal: Value,
  isMisfit: boolean,
): boolean {
  return !isMisfit && same(working, proposal);
}
