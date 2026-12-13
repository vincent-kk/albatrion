// Frozen for judge W from src/core/engine/settle/utils/loadProtection/readInitialPortions.ts at 544b08ba1.
import type { FieldPath } from '@/schema-form/core/engine/settle/types/address';
import type { ModelValue } from '@/schema-form/core/engine/settle/types/modelData';
import type { LoadProtection, ReadLoadTypes } from '@/schema-form/core/engine/settle/types/sourceState';
import { isWithinPath } from '../readings/isWithinPath';
import { readPathValue } from '../readings/readPathValue';
import { acceptsInitialValue } from './acceptsInitialValue';
import { readInitialPortion } from './readInitialPortion';

/** Both raw initial channels and the selection needed to read their children. */
export interface InitialPortions {
  /** Index of the first containing scope, or -1 for an enclosure. */
  readonly scope: number;
  /** Typed address at which these channels were read. */
  readonly path: FieldPath;
  /** Selected kinds at this address, absent for an opaque place. */
  readonly types: ReturnType<ReadLoadTypes>;
  /** Supplied input after checking ancestors, including a rejected leaf. */
  readonly input: ModelValue;
  /** Entries supplied by earlier defaults after checking ancestors. */
  readonly fallback: ModelValue;
}

/**
 * Read both initial channels, extending a direct parent's reading within its scope.
 * @param load - Operation-local scopes and raw source channels
 * @param path - Typed address of the requested portions
 * @param readTypes - Selected kinds for this walk's fixed solution
 * @param parent - Optional reading from the same load and selection
 * @returns Raw portions and the selection their children need for acceptance
 */
export const readInitialPortions = (
  load: LoadProtection,
  path: FieldPath,
  readTypes: ReadLoadTypes,
  parent?: InitialPortions,
): InitialPortions => {
  const scope = load.scopes.findIndex((scope) => isWithinPath(scope, path));
  const types = readTypes(path);
  if (
    scope !== -1 &&
    parent?.scope === scope &&
    parent.path.length + 1 === path.length &&
    isWithinPath(parent.path, path)
  ) {
    const token = path[parent.path.length];
    return {
      scope,
      path,
      types,
      input: readChildPortion(parent, token, parent.input),
      fallback: readChildPortion(parent, token, parent.fallback),
    };
  }
  return {
    scope,
    path,
    types,
    input: readInitialPortion(load, path, readTypes, 'input'),
    fallback: readInitialPortion(load, path, readTypes, 'default'),
  };
};

/**
 * Check the parent as an ancestor before reading one channel's child.
 * @param parent - Reading that supplies the selected kinds of the parent
 * @param token - The direct child's typed key or array position
 * @param raw - Raw initial channel at the parent
 * @returns The child's raw source, or absence when the parent blocks it
 */
function readChildPortion(
  parent: InitialPortions,
  token: FieldPath[number],
  raw: ModelValue,
): ModelValue {
  return acceptsInitialValue(() => parent.types, parent.path, raw)
    ? readPathValue(raw, [token])
    : undefined;
}
