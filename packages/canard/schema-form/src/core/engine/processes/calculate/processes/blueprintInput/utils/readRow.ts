import type { BlueprintNode } from '../../../../../structures/blueprint';
import type { SchemaSite } from '../../../structures/contract/types/formEngine';
import { EDGE_NOT_DESCRIBED_MESSAGE } from '../constants/errorMessages';
import { contributionSources } from './sources/contributionSources';
import { edgeSources } from './sources/edgeSources';
import { readFallbackRow } from './readRow/readFallbackRow';
import { selectSchemaFacets } from './selectSchemaFacets';

/**
 * Read the behavior row of a live field: the row its first typed facet selects on the edge that carries it, or,
 * when no selected facet states kinds, the anchor's row retyped to the solved kinds. When the selection is the
 * anchor edge's own contribution list and the edge carries merged facets, their typed facet is the one found once.
 * @param site - The field's schema facts
 * @returns The row; a retyped row is a new object that inherits the anchor
 * @throws Error when the site's objects were not described by `describeBlueprint`
 */
export function readRow(site: SchemaSite): BlueprintNode {
  const anchor = edgeSources.get(site.edge);
  if (!anchor) throw new Error(EDGE_NOT_DESCRIBED_MESSAGE);
  const constant = site.selections === site.edge.contributions ? anchor.facets : undefined;
  const typed = constant ? constant.typed : selectSchemaFacets(site.selections).find(({ kinds }) => kinds !== undefined);
  const source = typed && contributionSources.get(typed);
  if (source) return source.node.declarationRows?.get(source.declaration.id) ?? source.node;
  return readFallbackRow(anchor.node, site.kinds);
}
