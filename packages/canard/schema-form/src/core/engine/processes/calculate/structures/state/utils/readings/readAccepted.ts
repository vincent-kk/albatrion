import type { FormReading } from '../../types/formReading';
import { readAs } from '../values/readAs';
import { readUngiven } from './readAccepted/readUngiven';

/**
 * Read a source under a value field's accepted kinds.
 * @param state - The state holding the mounted field's compiled acceptance mask.
 * @param id - A leaf occurrence id.
 * @param value - The source to read.
 * @returns The accepted reading, or undefined when none exists (see `readAs`, and `readUngiven` for no source).
 */
export function readAccepted(
  state: Pick<FormReading, 'acceptAt' | 'parent' | 'hasReceivedData'>,
  id: number,
  value: unknown,
): unknown {
  const mask = state.acceptAt[id];
  return value === undefined
    ? readUngiven(state, id, mask)
    : readAs(mask, value);
}
