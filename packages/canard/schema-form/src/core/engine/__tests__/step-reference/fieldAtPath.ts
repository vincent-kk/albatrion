import type { Field, Reading } from './types';

/**
 * Resolve an address using the currently selected occurrence when available.
 * @param fields - Current source layout.
 * @param path - Canonical address to resolve.
 * @param reading - Public reading at the same address.
 * @returns The selected occurrence or a stored candidate when no reading exists.
 */
export function fieldAtPath(
  fields: readonly Field[],
  path: string,
  reading: Reading | undefined,
): Field | undefined {
  return (
    fields.find(
      (field) =>
        field.path === path && field.slot.instance === reading?.instance,
    ) ?? fields.find((field) => field.path === path)
  );
}
