import type { ModelValue } from '../../../types/modelData';
import type { SettlementState } from '../../../types/settlementState';
import type { FieldSource } from '../../../types/sourceState';
import { readInstalledSource } from '../../../utils/sources/readInstalledSource';
import { readStorageTemplates } from '../../../utils/sources/readStorageTemplates';

/**
 * Read the committed source channel represented by a public record.
 * @param state - Store and authored templates from the committed endpoint.
 * @param source - Installed slot, when one exists for the record.
 * @param isOpaque - Whether selected strategy owns the whole source at this address.
 * @returns The raw leaf, object envelope or complete stored array.
 */
export const readRecordSource = (
  state: SettlementState,
  source: FieldSource | undefined,
  isOpaque = false,
): ModelValue => {
  if (!isOpaque && source?.rawContainer === 'object') return source.object;
  const template = source && state.blueprint.nodes[source.template];
  return source &&
    template &&
    (source.rawContainer === 'array' ||
      (isOpaque && source.rawContainer === 'object'))
    ? readInstalledSource(
        state.sources,
        template,
        source,
        readStorageTemplates(state.blueprint.root, source.path),
      )
    : source?.value;
};
