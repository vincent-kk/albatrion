import type { FieldNodeRecord } from '../types/record';

/**
 * Append an input emission to the open delivery.
 * @param node - Record representing the input's lifetime at entry
 * @param value - Captured stored source or copied relay payload, including undefined
 */
export function recordInputEmission<Self extends FieldNodeRecord<Self>>(
  node: Self,
  value: unknown,
): void {
  const emissions = (node.rootNode.runtime.inputEmissions ??= []);
  const entry = { node, value };
  if (emissions.at(-1)?.node === node) emissions[emissions.length - 1] = entry;
  else emissions.push(entry);
}
