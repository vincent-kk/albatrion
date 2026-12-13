// Frozen for judge W from src/core/engine/settle/utils/loadProtection/readInitialPortion.ts at 544b08ba1.
import type { FieldPath } from '@/schema-form/core/engine/settle/types/address';
import type { ModelValue } from '@/schema-form/core/engine/settle/types/modelData';
import type { LoadProtection, ReadLoadTypes } from '@/schema-form/core/engine/settle/types/sourceState';
import { isWithinPath } from '../readings/isWithinPath';
import { readPathValue } from '../readings/readPathValue';
import { writePath } from '../writes/writePath';
import { acceptsInitialValue } from './acceptsInitialValue';

/**
 * Read one initial channel through ancestors that still accept that channel's source.
 * @param load - Operation-local source channels
 * @param path - Address of the sought portion
 * @param readTypes - Selected field kinds in the current reading
 * @param kind - Initial data or entries supplied by defaults
 * @returns The raw portion, including a rejected leaf, or absence
 */
export const readInitialPortion = (
  load: LoadProtection,
  path: FieldPath,
  readTypes: ReadLoadTypes,
  kind: 'input' | 'default',
): ModelValue => {
  const scope = load.scopes.findIndex((scope) => isWithinPath(scope, path));
  if (scope === -1) {
    let enclosure: ModelValue;
    for (let index = 0; index < load.scopes.length; index++) {
      const child = load.scopes[index];
      if (!isWithinPath(path, child)) continue;
      const value = readScopeValue(load, index, kind);
      if (value !== undefined)
        enclosure = writePath(enclosure, child.slice(path.length), value);
    }
    return enclosure;
  }
  const scopePath = load.scopes[scope];
  let raw = readScopeValue(load, scope, kind);
  for (let depth = scopePath.length; depth < path.length; depth++) {
    if (!acceptsInitialValue(readTypes, path.slice(0, depth), raw))
      return undefined;
    raw = readPathValue(raw, [path[depth]]);
  }
  return raw;
};

/** Read raw entries at the exact root of a scoped load. */
function readScopeValue(
  load: LoadProtection,
  index: number,
  kind: 'input' | 'default',
): ModelValue {
  if (kind === 'default') return load.defaults?.[index];
  const path = load.scopes[index];
  return load.anchors.find(
    ({ source, origin }) =>
      origin.kind === 'input' &&
      path.length === source.path.length &&
      isWithinPath(path, source.path),
  )?.source.value;
}
