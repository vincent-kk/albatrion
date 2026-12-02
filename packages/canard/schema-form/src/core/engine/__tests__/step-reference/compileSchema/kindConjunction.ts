import { append } from '../append';
import { isRecord } from '../isRecord';
import type { ReferenceTarget, localReferences } from './localReferences';

/**
 * Read the declaration and its static conjunction without following alternative branches.
 * @param field - Authored declaration and pointer.
 * @param resolve - Resource-aware local reference lookup.
 * @param visiting - Ancestors in this traversal, used to cut reference re-entry.
 * @param cycle - Optional recorder for a cut reference in an inferred alternative.
 * @returns The fixed conjunction with its authored locations.
 */
export function kindConjunction(
  field: ReferenceTarget,
  resolve: ReturnType<typeof localReferences>,
  visiting: readonly string[],
  cycle?: { isFound: boolean },
): ReferenceTarget[] {
  if (visiting.includes(field.schemaPath)) {
    if (cycle) cycle.isFound = true;
    return [];
  }
  const { schema, schemaPath } = field;
  const stack = [...visiting, schemaPath];
  const target =
    typeof schema.$ref === 'string'
      ? resolve(schema.$ref, schemaPath)
      : undefined;
  const parts = target
    ? [field, ...kindConjunction(target, resolve, stack, cycle)]
    : [field];
  if (!Array.isArray(schema.allOf)) return parts;
  for (const [index, part] of schema.allOf.entries()) {
    if (
      !isRecord(part) ||
      (isRecord(part.controls) && part.controls.active !== undefined)
    )
      continue;
    parts.push(
      ...kindConjunction(
        {
          schema: part,
          schemaPath: append(append(schemaPath, 'allOf'), String(index)),
        },
        resolve,
        stack,
        cycle,
      ),
    );
  }
  return parts;
}
