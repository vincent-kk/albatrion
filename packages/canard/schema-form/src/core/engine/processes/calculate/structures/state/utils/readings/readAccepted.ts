import type { FormReading } from '../../types/formReading';
import { readAs } from '../values/readAs';

/**
 * Read a source under a value field's accepted kinds.
 * @param state - The state holding the mounted field's compiled acceptance mask.
 * @param id - A leaf occurrence id.
 * @param value - The source to read.
 * @returns The accepted reading, or undefined when none exists (see `readAs`).
 */
export function readAccepted(state: Pick<FormReading, 'acceptAt'>, id: number, value: unknown): unknown {
  return readAs(state.acceptAt[id], value);
}
