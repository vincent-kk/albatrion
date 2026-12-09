import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { ModelValue } from '../../types/modelData';
import type { SettlementState } from '../../types/settlementState';
import type { FieldSource } from '../../types/sourceState';
import { readInstalledSource } from './readInstalledSource';
import { readStorageTemplates } from './readStorageTemplates';

/**
 * Read the source held at an address independently of selected kinds.
 * @param source - Installed binding, if the field has one.
 * @param state - Store and template graph used to reconstruct the payload. Omit for a kind-only read.
 * @param isOpaque - Whether a whole-payload read includes split object children.
 * @returns A scalar, object envelope or installed array. A kind-only array uses an empty representative.
 */
export const readHeldSource = (
  source: FieldSource | undefined,
  state?: Pick<SettlementState, 'sources' | 'blueprint'>,
  isOpaque = false,
): ModelValue => {
  if (!source) return undefined;
  if (source.rawContainer === 'object' && (!isOpaque || !state))
    return source.object;
  if (!state)
    return source.array && source.rawContainer === 'array'
      ? EMPTY_ARRAY
      : source.value;
  const template = state.blueprint.nodes[source.template];
  return template && source.rawContainer !== undefined
    ? readInstalledSource(
        state.sources,
        template,
        source,
        readStorageTemplates(state.blueprint.root, source.path),
      )
    : source.value;
};
