import type { SettlementState } from '../../types/settlementState';
import type { FieldReading } from '../../types/solvedState';
import { readInstalledSource } from '../../utils/sources/readInstalledSource';
import { readStorageTemplates } from '../../utils/sources/readStorageTemplates';

/**
 * Read the selected portion of an installed source, retaining raw array entries.
 * @param state - Engine store after its operation
 * @param field - Published reading selecting the portion of a split address
 * @returns Raw source comparable to the reference's kept source
 */
export function readComparedSource(
  state: SettlementState,
  field: FieldReading,
) {
  const source =
    field.slot === undefined ? undefined : state.sources.get(field.slot);
  const template = source && state.blueprint.nodes[source.template];
  if (!source || !template) return undefined;
  const isArrayOnly =
    field.types.includes('array') && !field.types.includes('object');
  const isObjectOnly =
    field.types.includes('object') && !field.types.includes('array');
  if (field.hasSplitLayout && source.rawContainer !== undefined) {
    if (isObjectOnly) return source.object;
    if (isArrayOnly && source.array === undefined) return undefined;
  }
  const stored =
    field.hasSplitLayout && isArrayOnly && source.rawContainer !== undefined
      ? { ...source, rawContainer: 'array' as const }
      : source;
  return stored.rawContainer === 'object'
    ? stored.object
    : readInstalledSource(
        state.sources,
        template,
        stored,
        readStorageTemplates(state.blueprint.root, source.path),
      );
}
