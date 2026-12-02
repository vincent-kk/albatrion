import { isArray } from '@winglet/common-utils/filter';

import type { BlueprintNode } from '../../../../blueprint';
import type { SettlementState } from '../../../types/settlementState';
import type { FieldSource } from '../../../types/sourceState';
import { readInstalledSource } from '../../../utils/sources/readInstalledSource';
import { readSlotStrategy } from '../../../utils/sources/readSlotStrategy';
import { readStorageTemplates } from '../../../utils/sources/readStorageTemplates';

/**
 * Read the value an inactive binding contributes to `inactiveValues`.
 * A retained terminal or array extent lists at its address. Path-owned object envelopes list through their children.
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
  const kept = readSlotStrategy(source);
  if (source.rawContainer === 'object') {
    if (
      kept === 'branch' ||
      (kept === undefined && template.strategyCapability.kind !== 'terminal')
    )
      return undefined;
    const layouts = readStorageTemplates(state.blueprint.root, source.path);
    return readSlotStrategy(source, undefined, layouts) === 'terminal'
      ? readInstalledSource(state.sources, template, source, layouts)
      : undefined;
  }
  const value = source.value;
  if (
    kept !== 'terminal' &&
    source.storage === 'split' &&
    typeof value === 'object' &&
    value !== null &&
    !isArray(value)
  )
    return undefined;
  return value;
}
