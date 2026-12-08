// Frozen for judge W from src/core/engine/settle/utils/loadProtection/readProtectedValue.ts at 544b08ba1.
import type { FieldPath } from '@/schema-form/core/engine/settle/types/address';
import type { ModelValue } from '@/schema-form/core/engine/settle/types/modelData';
import type { LoadProtection, ReadLoadTypes } from '@/schema-form/core/engine/settle/types/sourceState';
import { isWithinPath } from '../readings/isWithinPath';
import { acceptsInitialValue } from './acceptsInitialValue';
import { isLoadScope } from './isLoadScope';
import { readInitialPortion } from './readInitialPortion';

/**
 * Read an accepted initial value owned at this address.
 * @param load - Scopes and initial-source anchors of the operation
 * @param path - Address whose exact portion is requested
 * @param readTypes - Selected field kinds in this reading
 * @returns Original input or an owned default portion, with the raw spelling intact
 */
export const readProtectedValue = (
  load: LoadProtection | undefined,
  path: FieldPath,
  readTypes: ReadLoadTypes,
): ModelValue => {
  if (!load) return undefined;
  if (!isLoadScope(load, path)) {
    const value = load.enclosures?.find(
      (source) =>
        source.path.length === path.length && isWithinPath(path, source.path),
    )?.value;
    return acceptsInitialValue(readTypes, path, value) ? value : undefined;
  }
  const input = readInitialPortion(load, path, readTypes, 'input');
  if (acceptsInitialValue(readTypes, path, input)) return input;
  const fallback = readInitialPortion(load, path, readTypes, 'default');
  return acceptsInitialValue(readTypes, path, fallback) &&
    load.anchors.some(
      ({ source, origin }) =>
        origin.kind === 'default' && isWithinPath(source.path, path),
    )
    ? fallback
    : undefined;
};
