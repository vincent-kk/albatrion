import {
  isDescendantPath,
  joinPointer,
  parsePointerSegments,
} from '@/schema-form/helpers/jsonPointer';

import type { FieldPath, InstanceId } from '../../../../types/address';
import type { FieldReading } from '../../../../types/solvedState';

/**
 * Recover a refused write's bound prefix and retain unresolved tokens as names.
 * @param fields - Readings the handler used before its writes were applied
 * @param path - Refused destination or original address when resolution failed
 * @returns Typed target used only to order the failure
 */
export function readRefusedTarget(
  fields: ReadonlyMap<InstanceId, FieldReading>,
  path: string,
): FieldPath {
  let prefix: FieldReading | undefined;
  for (const field of fields.values()) {
    const from = field.context.dataPath;
    if (from === path) return field.path;
    if (
      isDescendantPath(path, from) &&
      (!prefix || prefix.path.length < field.path.length)
    )
      prefix = field;
  }
  const suffix = path.slice(prefix?.context.dataPath.length ?? 0);
  return [
    ...(prefix?.path ?? []),
    ...parsePointerSegments(suffix).map((segment) =>
      typeof segment === 'string' ? segment : joinPointer([segment]).slice(1),
    ),
  ];
}
