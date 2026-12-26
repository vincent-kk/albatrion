import { isRecord } from '../isRecord';
import { permutation } from '../permutation';
import type { Schema } from '../types';

/**
 * Permute siblings and host selectors, preserving property names and declaration contents.
 * @param schema - Authored form with property records and allOf lists.
 * @param seed - Reproducible text order.
 * @returns Equivalent declarations in permuted order.
 */
export function permuteSchema(schema: Schema, seed: number): Schema {
  const random = permutation(seed);
  /**
   * Reorder a list and ensure it actually moves when there is a choice.
   * @param entries - Sibling properties or declarations.
   * @returns The reordered list with the original entries.
   */
  const shuffle = <T>(entries: readonly T[]): T[] => {
    const permuted = random(entries);
    return permuted.every((entry, index) => entry === entries[index])
      ? permuted.reverse()
      : permuted;
  };

  /**
   * Follow schema positions without reordering default values or any handler's output.
   * @param node - One schema position, potentially a boolean predicate.
   * @returns Schema with recursively permuted sibling or allOf entries.
   */
  function visit(node: unknown): unknown {
    if (!isRecord(node)) return node;
    return Object.fromEntries(
      Object.entries(node).map(([key, value]) => {
        if (key === 'properties' && isRecord(value))
          return [
            key,
            Object.fromEntries(
              shuffle(Object.entries(value)).map(([name, child]) => [
                name,
                visit(child),
              ]),
            ),
          ];
        if (key === 'prefixItems' && Array.isArray(value))
          return [key, value.map(visit)];
        if (key === 'allOf' && Array.isArray(value))
          return [key, shuffle(value).map(visit)];
        if (key === 'items' || key === 'if' || key === 'then' || key === 'else')
          return [key, visit(value)];
        return [key, value];
      }),
    );
  }

  const result = visit(schema);
  return isRecord(result) ? result : schema;
}
