import { isArray } from '@winglet/common-utils/filter';

import type { BlueprintNode } from '../../../../blueprint';
import type { SettlementState } from '../../../types/settlementState';
import type { FieldSource } from '../../../types/sourceState';
import { readInstalledSource } from '../../../utils/sources/readInstalledSource';
import { readSlotStrategy } from '../../../utils/sources/readSlotStrategy';
import { readStorageTemplates } from '../../../utils/sources/readStorageTemplates';

/**
 * Read the value an inactive binding contributes to `inactiveValues`.
 * Whole values and array extents list at their own address. Split object envelopes list their children.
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
  const layouts = readStorageTemplates(state.blueprint.root, source.path);
  if (
    readSlotStrategy(source, undefined, layouts) === 'terminal' ||
    source.rawContainer === 'array'
  )
    return readInstalledSource(state.sources, template, source, layouts);
  const value = source.value;
  if (
    source.storage === 'split' &&
    typeof value === 'object' &&
    value !== null &&
    !isArray(value)
  )
    return undefined;
  return value;
}
