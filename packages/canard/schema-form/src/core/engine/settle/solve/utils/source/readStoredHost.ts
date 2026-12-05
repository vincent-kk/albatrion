import { getFeatureNodeIndex } from '../../../../blueprint';
import type { ModelValue } from '../../../types/modelData';
import type { SolveInput } from '../../../types/solve';
import { readStorageEntries } from '../../../utils/sources/readStorageEntries';
import type { ProjectedField } from '../../types/projectedField';
import { excludesStoredChild } from './readStoredHost/utils/excludesStoredChild';
import { readNamedStoredRoutes } from './readStoredHost/utils/readNamedStoredRoutes';
import { readStoredPortion } from './readStoredHost/utils/readStoredPortion';

/**
 * Read the host's live candidate source before interpretation, using typed
 * schema edges to omit every possible derived target and its descendants.
 * @param input - Blueprint and source lookup for this Solve.
 * @param host - Current live host with its own candidate binding.
 * @returns The eligible stored value, including any installed array extent.
 */
export function readStoredHost(input: SolveInput, host: ProjectedField): ModelValue {
  const index = getFeatureNodeIndex(input.blueprint);
  let layouts = [input.blueprint.root];
  if (index.derivedNodes.has(input.blueprint.root.id)) return undefined;
  for (const part of host.source.path) {
    if (excludesStoredChild(index, layouts, part)) return undefined;
    layouts = typeof part === 'number'
      ? readStorageEntries(layouts, part).map(({ node }) => node)
      : layouts.flatMap((layout) => readNamedStoredRoutes(layout).get(part)?.map(({ node }) => node) ?? []);
  }
  return readStoredPortion({ index, resolveSourceSlot: input.resolveSourceSlot }, layouts, {
    value: host.source.value,
    source: host.source,
    projected: host,
    store: input.sources,
  });
}
