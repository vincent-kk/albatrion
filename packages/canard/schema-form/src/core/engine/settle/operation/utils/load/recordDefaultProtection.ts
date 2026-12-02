import type { BlueprintNode } from '../../../../blueprint';
import type { FieldPath } from '../../../types/address';
import type { ModelValue } from '../../../types/modelData';
import type { SelectDefault } from '../../../types/reactions';
import type {
  LoadProtection,
  ReadProtectionTypes,
} from '../../../types/sourceState';
import { acceptsInitialValue } from '../../../utils/loadProtection/acceptsInitialValue';
import { mergeLoadValues } from '../../../utils/loadProtection/mergeLoadValues';
import { isWithinPath } from '../../../utils/readings/isWithinPath';
import { readPathValue } from '../../../utils/readings/readPathValue';
import { writePath } from '../../../utils/writes/writePath';

/**
 * Retain only the entries a default supplied, for later provisional type checks.
 * @param load - Existing initial scopes and portions
 * @param path - Address that received the effective fill
 * @param origin - Default reaction including its own raw contribution
 * @param template - Selected layout at the filled place
 * @param readTypes - Kinds selected before the write
 * @returns Load protection for the next Solve without changing the original snapshot
 */
export const recordDefaultProtection = (
  load: LoadProtection,
  path: FieldPath,
  origin: NonNullable<ReturnType<SelectDefault>>['origin'],
  template: BlueprintNode | undefined,
  readTypes: ReadProtectionTypes,
): LoadProtection => {
  const scope = load.scopes.findIndex((scope) => isWithinPath(scope, path));
  const { initial } = origin;
  if (scope === -1 || initial === undefined) return load;
  const relative = path.slice(load.scopes[scope].length);
  const defaults = load.scopes.map((_, index) => load.defaults?.[index]);
  defaults[scope] = writePath(
    defaults[scope],
    relative,
    mergeLoadValues(
      readPathValue(defaults[scope], relative),
      initial,
      path,
      template,
      {
        accepts: (path: FieldPath, value: ModelValue) =>
          acceptsInitialValue(readTypes, path, value),
        readStrategy: readTypes.readStrategy,
      },
    ),
  );
  return {
    ...load,
    defaults,
    anchors: [
      ...load.anchors,
      {
        source: {
          slot: origin.slot,
          path,
          template: template?.id ?? 0,
          value: initial,
        },
        origin: { kind: 'default', declaration: origin.rule.declaration },
      },
    ],
  };
};
