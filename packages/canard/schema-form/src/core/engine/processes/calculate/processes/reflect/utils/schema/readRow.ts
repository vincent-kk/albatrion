import { SCHEMA_TYPE_NULL } from '@/schema-form/constants/jsonSchemaTypes';

import { selectFacetDeclarations } from '../../../../../../structures/blueprint';
import type { BlueprintNode } from '../../../../../../structures/blueprint';
import type { SchemaSite } from '../../../../structures/contract/types/calculator';
import { readOwnDeclarations } from '../../../../structures/contract/utils/declarations/readOwnDeclarations';
import { readFallbackRow } from './readRow/readFallbackRow';

/**
 * Read the behavior row of a live field: the row its first typed facet selects on the edge that carries it, or,
 * when no selected facet states kinds, the anchor's row retyped to the solved kinds. When the selection is the
 * anchor edge's own contribution list and the edge carries its merged schema, the typed facet is the one found there.
 * @param site - The field's schema facts
 * @returns The row; a retyped row is a new object that inherits the anchor
 */
export function readRow(site: SchemaSite): BlueprintNode {
  const anchor = site.edge.authored;
  const constant = site.selections === site.edge.contributions ? anchor.schema : undefined;
  const typed = constant ? constant.typed : selectFacetDeclarations(readOwnDeclarations(site.selections)).find(({ ownTypes }) => ownTypes !== undefined);
  const source = typed && site.selections.find(({ authored }) => authored.declaration === typed)?.authored;
  if (!source) return readFallbackRow(anchor.node, site.kinds);
  const row = source.node.declarationRows?.get(source.declaration.id) ?? source.node;
  const { schema } = source.declaration;
  return typeof schema === 'object' && schema.type === undefined && row.isNullable && !site.kinds.includes(SCHEMA_TYPE_NULL)
    ? readFallbackRow(row, site.kinds)
    : row;
}
