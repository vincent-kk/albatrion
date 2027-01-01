import { NODE_TYPE_UNION, NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';
import { SCHEMA_TYPE_NULL } from '@/schema-form/constants/jsonSchemaTypes';

import { CONTAINER_KIND_MASK, SCALAR_KIND_MASK, foldAllowedTypes } from '../../../../../../foundations/utils/nodeIdentity/foldAllowedTypes';
import { readNodeType } from '../../../../../../foundations/utils/nodeIdentity/readNodeType';
import type { SchemaTypeName } from '../../../../../../foundations/types/schemaType';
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
 * The row has the kind of the place that the calculation chose (`SchemaSite.container`), so a field never has rows or names and the
 * type of a field without them. A place without children has the kinds of the field where the declaration has none of them: an object that
 * a number narrows is a number. The row allows null exactly while the field takes it (`readAcceptedKinds`), whichever declaration gives the
 * row. Its kind and its schema type do not follow: the strategy is solved for that kind.
 * @param site - The field's schema facts
 * @returns The row; a retyped row inherits the selected one, one object for the same row and kinds
 */
export function readRow(site: SchemaSite): BlueprintNode {
  const anchor = site.edge.authored;
  if (anchor.node.kind === NODE_TYPE_VIRTUAL) return anchor.node;
  const constant = site.selections === site.edge.contributions ? anchor.schema : undefined;
  const typed = constant ? constant.typed : readTyped(site);
  const found = typed && site.selections.find(({ authored }) => authored.declaration === typed)?.authored;
  // Several kinds of node can hold one declaration, and the calculation tells which one counts.
  const source = found && site.typedEdge ? (findOnEdge(site, found) ?? found) : found;
  const row = source
    ? source.node.declarationRows?.get(source.declaration.id) ?? source.node
    : readFallbackRow(anchor.node, site.kinds);
  const accepted = readAcceptedKinds(site);
  const isNullable = accepted.includes(SCHEMA_TYPE_NULL);
  const hasPlace = site.container ? row.kind === site.container || row.kind === NODE_TYPE_UNION : takesOneOf(row, accepted);
  if (hasPlace && row.isNullable === isNullable) return row;
  const { kind, schemaType } = hasPlace ? row : site.container ? { kind: site.container, schemaType: site.container } : readNodeType(accepted);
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

/** Tell whether a row has one of the kinds that a field takes. Null alone asks for none, because it has no input. */
const takesOneOf = ({ schemaType }: BlueprintNode, accepted: readonly SchemaTypeName[]): boolean => {
  const kinds = foldAllowedTypes(accepted) & (CONTAINER_KIND_MASK | SCALAR_KIND_MASK);
  return kinds === 0 || schemaType === undefined || (foldAllowedTypes(schemaType) & kinds) !== 0;
};
