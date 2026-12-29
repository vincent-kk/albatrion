import { SCHEMA_TYPE_NULL } from '@/schema-form/constants/jsonSchemaTypes';

import { belongsToShape, decidesKind, selectFacetDeclarations, writesNull } from '../../../../../../structures/blueprint';
import type { BlueprintNode, PropertyDeclaration } from '../../../../../../structures/blueprint';
import type { SchemaSite } from '../../../../structures/contract/types/calculator';
import { readOwnDeclarations } from '../../../../structures/contract/utils/declarations/readOwnDeclarations';
import { readFallbackRow } from './readRow/readFallbackRow';

/**
 * Read the behavior row of a live field: the row that the declaration which decides the node (`findTyped`) selects on the edge
 * that carries it, or, when no selected declaration states kinds, the anchor's row retyped to the solved kinds. When the
 * selection is the anchor edge's own contribution list and the edge carries its merged schema, the declaration is the one found
 * there.
 * A row whose kind is only inferred loses its null, never its kind, when an applied type excludes null: the strategy
 * is solved for that kind.
 * @param site - The field's schema facts
 * @returns The row; a retyped row is a new object that inherits the anchor
 */
export function readRow(site: SchemaSite): BlueprintNode {
  const anchor = site.edge.authored;
  const constant = site.selections === site.edge.contributions ? anchor.schema : undefined;
  const typed = constant ? constant.typed : findTyped(readOwnDeclarations(site.selections), site.hasSeveralShapes);
  const source = typed && site.selections.find(({ authored }) => authored.declaration === typed)?.authored;
  if (!source) return readFallbackRow(anchor.node, site.kinds);
  const row = source.node.declarationRows?.get(source.declaration.id) ?? source.node;
  const { schema, ownTypes } = source.declaration;
  return ownTypes && row.isNullable && !writesNull(schema) && !site.kinds.includes(SCHEMA_TYPE_NULL)
    ? readFallbackRow(row, ownTypes.filter((kind) => kind !== SCHEMA_TYPE_NULL))
    : row;
}

/** Find the declaration that decides the node: the first one with a type that gives settings, else that of another shape. */
function findTyped(own: readonly PropertyDeclaration[], hasSeveralShapes?: boolean): PropertyDeclaration | undefined {
  return (
    selectFacetDeclarations(own, hasSeveralShapes).find(decidesKind) ??
    own.find((declaration) => !declaration.isAdmissionOnly && belongsToShape(declaration) && decidesKind(declaration))
  );
}
