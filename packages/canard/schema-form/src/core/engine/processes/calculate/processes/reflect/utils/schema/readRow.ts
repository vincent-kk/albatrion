import { NODE_TYPE_UNION, NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';
import { SCHEMA_TYPE_NULL } from '@/schema-form/constants/jsonSchemaTypes';

import { foldAllowedTypes } from '../../../../../../foundations/utils/nodeIdentity/foldAllowedTypes';
import { isNullOnlyType } from '../../../../../../foundations/utils/nodeIdentity/isNullOnlyType';
import { readNodeType } from '../../../../../../foundations/utils/nodeIdentity/readNodeType';
import type { BlueprintNode } from '../../../../../../structures/blueprint';
import type { SchemaSite } from '../../../../structures/contract/types/calculator';
import { readAcceptedKinds } from './readAcceptedKinds';
import { readFallbackRow } from './readRow/readFallbackRow';
import { retypeRow } from './readRow/retypeRow';
import { readTyped } from './readRow/readTyped';

/**
 * Read the behavior row of a live field: the row that the declaration which decides the node (`readTyped`) selects on the edge
 * that carries it, or, when no selected declaration states kinds, the anchor's row retyped to the solved kinds. When the
 * selection is the anchor edge's own contribution list and the edge carries its merged schema, the declaration is the one found
 * there.
 * The row has a kind of the place that the calculation chose (`SchemaSite.placeTypes`), so a field never has rows or names and the type of a
 * field without them, and an object that a number narrows is a number. A place keeps its kinds, so the type of a node never changes in place by
 * what the field takes. Null alone has no input, so every row stays there. The row allows null exactly while the field takes it (`readAcceptedKinds`), whichever declaration gives the
 * row. Its kind and its schema type do not follow: the strategy is solved for that kind.
 * @param site - The field's schema facts
 * @returns The row; a retyped row inherits the selected one, one object for the same row and kinds
 */
export function readRow(site: SchemaSite): BlueprintNode {
  const anchor = site.edge.authored;
  if (anchor.node.kind === NODE_TYPE_VIRTUAL) return anchor.node;
  const constant = site.selections === site.edge.contributions ? anchor.schema : undefined;
  const typed = constant ? constant.typed : readTyped(site);
  // Several kinds of node can hold one declaration, each with a copy of it, and the calculation tells which one counts.
  const found = typed && site.selections.find(({ authored }) => authored.declaration.id === typed.id)?.authored;
  const source = found && site.typedEdge ? (findOnEdge(site, found) ?? found) : found;
  const row = source
    ? source.node.declarationRows?.get(source.declaration.id) ?? source.node
    : readFallbackRow(anchor.node, site.kinds);
  const isNullable = readAcceptedKinds(site).includes(SCHEMA_TYPE_NULL);
  const place = site.placeTypes && !isNullOnlyType(site.placeTypes) ? readNodeType(site.placeTypes) : undefined;
  const isOfPlace = !place || (row.kind === NODE_TYPE_UNION ? sharesKind(row, place) : row.kind === place.kind);
  if (isOfPlace && row.isNullable === isNullable) return row;
  const { kind, schemaType } = isOfPlace ? row : place;
  return retypeRow(row, { kind, schemaType, isNullable });
}

/** Find on the edge that gives the row the contribution of a declaration that another edge holds as well, with its kinds. */
const findOnEdge = (
  { typedEdge, selections }: SchemaSite,
  { declaration: { id } }: SchemaSite['selections'][number]['authored'],
) =>
  selections.find(
    ({ authored: { node, declaration } }) =>
      node === typedEdge!.authored.node && declaration.id === id && declaration.ownTypes !== undefined,
  )?.authored;

/** Tell whether a node of several kinds has one of a place. It has a place for each, and is the same node in all of them. */
const sharesKind = (row: BlueprintNode, { schemaType }: ReturnType<typeof readNodeType>): boolean =>
  (foldAllowedTypes(row.schemaType) & foldAllowedTypes(schemaType)) !== 0;
