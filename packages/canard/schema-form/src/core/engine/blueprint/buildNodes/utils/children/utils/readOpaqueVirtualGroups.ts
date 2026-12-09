import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import { hasStoredDerivation } from '../../../../utils/features/hasStoredDerivation';
import type {
  StoredDerivation,
  StoredVirtualTarget,
} from '../../../../utils/features/storedDerivation';

/**
 * Read virtual declarations from an opaque schema without building child nodes.
 * @param owners - Authored contributors to this data address.
 * @returns Virtual names and their real targets for the shared address rule.
 */
export function readOpaqueVirtualGroups(
  owners: readonly StoredDerivation[],
): StoredVirtualTarget[] {
  return owners.flatMap(({ schema: { options } }) => {
    if (!isPlainObject(options) || !isPlainObject(options.virtual)) return [];
    return Object.entries(options.virtual).flatMap(([name, group]) =>
      isPlainObject(group) && isArray(group.fields)
        ? [
            {
              name,
              members: group.fields.filter(
                (field): field is string => typeof field === 'string',
              ),
              hasDerivation: hasStoredDerivation(group.controls),
            },
          ]
        : [],
    );
  });
}
