import type { FieldPath } from '../../types/address';
import type { ModelValue } from '../../types/modelData';
import type { FieldSource, LoadProtection } from '../../types/sourceState';
import { isLoadScope } from './isLoadScope';
import { isWithinPath } from '../readings/isWithinPath';
import { readPathValue } from '../readings/readPathValue';

/**
 * Read protected initial data at one model address.
 * @param load - Scopes and initial-source anchors of the operation
 * @param path - Address whose exact portion is requested
 * @returns Supplied input, then a protected default, or absence
 */
export const readProtectedValue = (
  load: LoadProtection | undefined,
  path: FieldPath,
): ModelValue => {
  if (!load || !isLoadScope(load, path)) return undefined;
  for (const kind of ['input', 'default'] as const) {
    for (const { source, origin } of load.anchors) {
      if (origin.kind !== kind || !isWithinPath(source.path, path)) continue;
      const value = readPathValue(
        anchorValue(source),
        path.slice(source.path.length),
      );
      if (value !== undefined) return value;
    }
  }
  return undefined;
};

/**
 * Restore a split protected source's container envelope.
 * @param source - An anchor known to own its source
 * @returns Raw value or the protected compound positions carried separately
 */
function anchorValue(source: FieldSource): ModelValue {
  if (source.storage !== 'split' || source.value !== undefined)
    return source.value;
  if (source.rawContainer === 'object') return source.object;
  if (source.rawContainer !== 'array' || !source.array) return undefined;
  const extras = new Map(
    source.array.rawExtras.map(({ index, value }) => [index, value]),
  );
  return Array.from({ length: source.array.length }, (_, index) =>
    extras.get(index),
  );
}
