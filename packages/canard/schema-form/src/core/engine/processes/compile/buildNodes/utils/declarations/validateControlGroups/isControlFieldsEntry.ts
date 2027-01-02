import { isArray } from '@winglet/common-utils/filter';

import { SCHEMA_GROUP } from '../../../../../../foundations/constants/schemaGroup';

/**
 * Tell whether one entry of `controls.fields` has the closed shape `{ targets: string[], controls? }`.
 * @param entry - Authored entry; what its `controls` hold is checked by the caller
 * @returns Whether the entry holds only those keys and lists its targets by name
 */
export const isControlFieldsEntry = (entry: unknown): boolean => {
  if (!entry || typeof entry !== 'object') return false;
  for (const key of Object.keys(entry))
    if (key !== 'targets' && key !== SCHEMA_GROUP.controls) return false;
  const targets: unknown = Reflect.get(entry, 'targets');
  return (
    isArray(targets) && targets.every((name) => typeof name === 'string')
  );
};
