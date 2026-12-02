import { fieldAtPath } from '../fieldAtPath';
import { isMisfitSource } from '../isMisfitSource';
import { keptSource } from '../keptSource';
import { readInput } from '../readInput';
import { selectedContainer } from '../selectedContainer';
import type { Field, Reading } from '../types';

/**
 * Judge the addressed field using the sources as edited so far in this step.
 * @param fields - Current bindings after any earlier writes.
 * @param path - The write's canonical address.
 * @param reading - Liveness and selected types in the solution the step started from.
 * @returns Whether the live field holds a source that its types reject.
 */
export function readWorkingMisfit(
  fields: readonly Field[],
  path: string,
  reading: Reading | undefined,
): boolean {
  if (!reading?.isLive || reading.nodeType === 'virtual') return false;
  const field = fieldAtPath(fields, path, reading);
  if (!field) return false;
  const { types } = reading;
  const raw = keptSource(field.slot, false, selectedContainer(types));
  return isMisfitSource(
    raw,
    readInput(raw, types),
    types,
    field.itemIndex !== undefined,
  );
}
