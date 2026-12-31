import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';
import { SCHEMA_TYPE_NULL } from '@/schema-form/constants/jsonSchemaTypes';

import { belongsToShape, findTypedDeclaration, selectFacetDeclarations } from '../../../../../../structures/blueprint';
import type { BlueprintNode, PropertyDeclaration } from '../../../../../../structures/blueprint';
import type { SchemaSite } from '../../../../structures/contract/types/calculator';
import { readOwnDeclarations } from '../../../../structures/contract/utils/declarations/readOwnDeclarations';
import { readAcceptedKinds } from './readAcceptedKinds';
import { readFallbackRow } from './readRow/readFallbackRow';
import { retypeRow } from './readRow/retypeRow';

/** The deciding declaration by the declarations that apply, null for none. A list of these never changes once a field shows it. */
type TypedBySelections = WeakMap<SchemaSite['selections'], PropertyDeclaration | null>;

/** For fields that one shape describes (`SchemaSite.hasSeveralShapes`). */
const typedOfSole: TypedBySelections = new WeakMap();

/** For fields that several shapes describe. */
const typedOfSeveral: TypedBySelections = new WeakMap();

/**
 * Read the behavior row of a live field: the row that the declaration which decides the node (`readTyped`) selects on the edge
 * that carries it, or, when no selected declaration states kinds, the anchor's row retyped to the solved kinds. When the
 * selection is the anchor edge's own contribution list and the edge carries its merged schema, the declaration is the one found
 * there.
 * The row allows null exactly while the field takes it (`readAcceptedKinds`), whichever declaration gives the row. Its kind and
 * its schema type do not follow: the strategy is solved for that kind.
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
  const isNullable = readAcceptedKinds(site).includes(SCHEMA_TYPE_NULL);
  if (row.isNullable === isNullable) return row;
  const { kind, schemaType } = row;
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

/** Read the declaration that decides the node: those that give settings are asked first, then every other shape. */
function readTyped({ selections, hasSeveralShapes, typed }: SchemaSite): PropertyDeclaration | undefined {
  if (typed !== undefined) return typed?.authored.declaration;
  const known = hasSeveralShapes ? typedOfSeveral : typedOfSole;
  const met = known.get(selections);
  if (met !== undefined) return met ?? undefined;
  const own = readOwnDeclarations(selections);
  const shapes = own.filter((declaration) => !declaration.isAdmissionOnly && belongsToShape(declaration));
  // Every facet is one of the declarations, so those that are all shapes stand for themselves.
  const asked = own.length === 1 && shapes.length === 1 ? shapes : [...selectFacetDeclarations(own, hasSeveralShapes), ...shapes];
  const found = findTypedDeclaration(asked);
  known.set(selections, found ?? null);
  return found;
}
