import type { FieldNodeRecord } from '../types/record';

/**
 * Append an already copied input emission to the open delivery.
 * @param node - Record representing the input's lifetime at entry
 * @param value - Copied emission, including an explicit undefined
 * @param channel - Direct input route, omitted for a relay through a parent
 */
export function recordInputEmission<Self extends FieldNodeRecord<Self>>(
  node: Self,
  value: unknown,
  channel?: 'write' | 'update',
): void {
  const emissions = (node.rootNode.runtime.inputRelays ??= []);
  const entry = { node, path: node.path, value, ...(channel && { channel }) };
  if (emissions.at(-1)?.node === node) emissions[emissions.length - 1] = entry;
  else emissions.push(entry);
}
