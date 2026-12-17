import type { FieldNodeRecord } from '../types/record';
import type { FieldNodeInputLifetime } from '../types/runtime';

/**
 * Append an input emission to the open delivery.
 * @param node - Record representing the input's lifetime at entry
 * @param value - Captured stored source or copied relay payload, including undefined
 * @param lifetime - Mount whose screen holds the emission
 */
export function recordInputEmission<Self extends FieldNodeRecord<Self>>(
  node: Self,
  value: unknown,
  lifetime?: FieldNodeInputLifetime,
): void {
  const emissions = (node.rootNode.runtime.inputEmissions ??= []);
  const entry = { node, value, lifetime };
  const previous = emissions.at(-1);
  if (previous?.node === node && previous.lifetime === lifetime)
    emissions[emissions.length - 1] = entry;
  else emissions.push(entry);
}
