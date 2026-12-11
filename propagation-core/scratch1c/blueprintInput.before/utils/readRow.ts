import type { BlueprintNode } from '../../../blueprint';
import type { SchemaSite } from '../../types/engineContract/formEngine';
import { contributionSources } from './sources/contributionSources';
import { edgeSources } from './sources/edgeSources';
import { readFallbackRow } from './readRow/readFallbackRow';
import { selectSchemaFacets } from './selectSchemaFacets';

/**
 * Read the behavior row of a live field: the row its first typed facet selects on the edge that carries it, or,
 * when no selected facet states kinds, the anchor's row retyped to the solved kinds.
 * @param site - The field's schema facts
 * @returns The row; a retyped row is a new object that inherits the anchor
 * @throws Error when the site's objects were not described by `describeBlueprint`
 */
export function readRow(site: SchemaSite): BlueprintNode {
  const typed = selectSchemaFacets(site.selections).find(({ kinds }) => kinds !== undefined);
  const source = typed && contributionSources.get(typed);
  if (source) return source.node.declarationRows?.get(source.declaration.id) ?? source.node;
  const anchor = edgeSources.get(site.edge)?.node;
  if (!anchor) throw new Error('An edge was not described by describeBlueprint');
  return readFallbackRow(anchor, site.kinds);
}
