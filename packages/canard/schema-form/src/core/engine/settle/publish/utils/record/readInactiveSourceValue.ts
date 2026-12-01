import { isArray } from '@winglet/common-utils/filter';

import type { BlueprintNode } from '../../../../blueprint';
import type { SettlementState } from '../../../types/settlementState';
import type { FieldSource } from '../../../types/sourceState';
import { readInstalledSource } from '../../../utils/sources/readInstalledSource';
import { readStorageTemplates } from '../../../utils/sources/readStorageTemplates';

/**
 * Read the value an inactive binding contributes to `inactiveValues`: a leaf's stored value
 * or a whole array. An object container contributes nothing of its own; its kept children are
 * listed instead, unless it stores a value that is not an object.
 * @param state - Committed store holding current position bindings
 * @param template - Template the binding was installed for
 * @param source - Inactive binding
 * @returns The stored value to list, or undefined when the binding lists nothing itself
 */
export function readInactiveSourceValue(
  state: SettlementState,
  template: BlueprintNode,
  source: FieldSource,
): unknown {
  if (template.kind === 'virtual' || source.array?.isExtentOnly)
    return undefined;
  if (source.rawContainer === 'array')
    return readInstalledSource(
      state.sources,
      template,
      source,
      readStorageTemplates(state.blueprint.root, source.path),
    );
  const value = source.value;
  if (
    template.strategy === 'branch' &&
    typeof value === 'object' &&
    value !== null &&
    !isArray(value)
  )
    return undefined;
  return value;
}
