import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';
import { SCHEMA_TYPE_NULL } from '@/schema-form/constants/jsonSchemaTypes';

import { belongsToShape, findTypedDeclaration, selectFacetDeclarations } from '../../../../../../structures/blueprint';
import type { BlueprintNode, PropertyDeclaration } from '../../../../../../structures/blueprint';
import type { SchemaSite } from '../../../../structures/contract/types/calculator';
import { readOwnDeclarations } from '../../../../structures/contract/utils/declarations/readOwnDeclarations';
import { readAcceptedKinds } from './readAcceptedKinds';
import { readFallbackRow } from './readRow/readFallbackRow';
import { retypeRow } from './readRow/retypeRow';

/**
 * Read the behavior row of a live field: the row that the declaration which decides the node (`findTyped`) selects on the edge
 * that carries it, or, when no selected declaration states kinds, the anchor's row retyped to the solved kinds. When the
 * selection is the anchor edge's own contribution list and the edge carries its merged schema, the declaration is the one found
 * there.
 * The row allows null exactly while the field takes it (`readAcceptedKinds`), whichever declaration gives the row. Its kind and
 * its schema type do not follow: the strategy is solved for that kind.
 * @param site - The field's schema facts
 * @returns The row; a retyped row inherits the selected one, one object for the same row and kinds
 */
export function readRow(site: SchemaSite): BlueprintNode {
  const row = findRow(site);
  if (row.kind === NODE_TYPE_VIRTUAL) return row;
  const { kind, schemaType } = row;
  return retypeRow(row, { kind, schemaType, isNullable: readAcceptedKinds(site).includes(SCHEMA_TYPE_NULL) });
}

/** Find the row that gives the field its kind and its strategy. */
function findRow(site: SchemaSite): BlueprintNode {
  const anchor = site.edge.authored;
  if (anchor.node.kind === NODE_TYPE_VIRTUAL) return anchor.node;
  const constant = site.selections === site.edge.contributions ? anchor.schema : undefined;
  const typed = constant ? constant.typed : findTyped(readOwnDeclarations(site.selections));
  const source = typed && site.selections.find(({ authored }) => authored.declaration === typed)?.authored;
  if (!source) return readFallbackRow(anchor.node, site.kinds);
  return source.node.declarationRows?.get(source.declaration.id) ?? source.node;
}

/** Find the declaration that decides the node: those that give settings are asked first, then every other shape. */
function findTyped(own: readonly PropertyDeclaration[]): PropertyDeclaration | undefined {
  const shapes = own.filter((declaration) => !declaration.isAdmissionOnly && belongsToShape(declaration));
  return findTypedDeclaration([...selectFacetDeclarations(own), ...shapes]);
}
