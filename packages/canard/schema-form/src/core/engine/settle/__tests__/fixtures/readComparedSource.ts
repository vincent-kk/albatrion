import type { SettlementState } from '../../types/settlementState';
import type { FieldReading } from '../../types/solvedState';
import type { FieldSource } from '../../types/sourceState';
import { readInstalledSource } from '../../utils/sources/readInstalledSource';
import { readStorageTemplates } from '../../utils/sources/readStorageTemplates';

/**
 * Read the installed source, retaining a union's raw portion across narrowing.
 * @param state - Engine store after its operation
 * @param field - Published reading selecting the portion of a split address
 * @returns Raw field source from the engine's independently selected layout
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
  const selectsSplitLayout =
    field.hasSplitLayout &&
    source.nodeType !== 'union' &&
    source.rawContainer !== undefined;
  if (selectsSplitLayout) {
    if (isObjectOnly) return source.object;
    if (isArrayOnly && source.array === undefined) return undefined;
  }
  const stored: FieldSource =
    selectsSplitLayout && isArrayOnly
      ? { ...source, rawContainer: 'array' }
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
