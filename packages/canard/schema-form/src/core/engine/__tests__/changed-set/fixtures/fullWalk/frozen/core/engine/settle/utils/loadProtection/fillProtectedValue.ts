// Frozen for judge W from src/core/engine/settle/utils/loadProtection/fillProtectedValue.ts at 544b08ba1.
import type { BlueprintNode } from '@/schema-form/core/engine/blueprint';
import type { FieldPath } from '@/schema-form/core/engine/settle/types/address';
import type { ModelValue } from '@/schema-form/core/engine/settle/types/modelData';
import type {
  LoadProtection,
  ReadProtectionTypes,
} from '@/schema-form/core/engine/settle/types/sourceState';
import { readPathValue } from '../readings/readPathValue';
import { acceptsInitialValue } from './acceptsInitialValue';
import { mergeLoadValues } from './mergeLoadValues';
import { readInitialPortion } from './readInitialPortion';
import { readProtectedValue } from './readProtectedValue';

/** Current raw value required to retain places outside a default's contribution. */
interface DefaultFill {
  /** Raw source before interpretation, composition or omission. */
  readonly readCurrent: () => ModelValue;
}

/**
 * Prepare the permitted fill of one load address.
 * @param load - Loaded data and earlier default portions
 * @param path - Address to fill
 * @param proposed - Authored default or reaction proposal
 * @param template - Layout supplying declared properties and fixed positions
 * @param readTypes - Selected kinds in the current solution
 * @param defaultFill - Present when only the default's new entries are supplied
 * @param initial - Both raw channels already read at this address in the same solution
 * @returns Permitted installation and, for a default, its own contribution
 */
export const fillProtectedValue = (
  load: LoadProtection,
  path: FieldPath,
  proposed: ModelValue,
  template: BlueprintNode | undefined,
  readTypes: ReadProtectionTypes,
  defaultFill?: DefaultFill,
  initial?: { readonly input: ModelValue; readonly fallback: ModelValue },
): {
  readonly value: ModelValue;
  readonly supplied?: ModelValue;
  readonly isBlocked?: boolean;
} => {
  const accepts = (path: FieldPath, value: ModelValue) =>
    acceptsInitialValue(readTypes, path, value);
  const extent = (path: FieldPath) => readProtectedValue(load, path, readTypes);
  const input = initial
    ? initial.input
    : readInitialPortion(load, path, readTypes, 'input');
  const fallback = initial
    ? initial.fallback
    : readInitialPortion(load, path, readTypes, 'default');
  const readStrategy = readTypes.readStrategy;
  const held = mergeLoadValues(input, fallback, path, template, {
    accepts,
    readStrategy,
  });
  if (!defaultFill) {
    const value = mergeLoadValues(held, proposed, path, template, {
      accepts,
      extent,
      readStrategy,
    });
    return { value, isBlocked: value === held };
  }
  const supplied = mergeLoadValues(held, proposed, path, template, {
    accepts,
    extent,
    readStrategy,
    onlySupplied: true,
  });
  if (supplied === undefined) return { value: undefined };
  const suppliedExtent = (address: FieldPath) =>
    extent(address) ?? readPathValue(supplied, address.slice(path.length));
  return {
    supplied,
    value: mergeLoadValues(
      supplied,
      defaultFill.readCurrent(),
      path,
      template,
      {
        extent: suppliedExtent,
        readStrategy,
      },
    ),
  };
};
