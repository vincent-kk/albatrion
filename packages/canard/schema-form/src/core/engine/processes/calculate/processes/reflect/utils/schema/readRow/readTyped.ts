import { belongsToShape, findTypedDeclaration, selectFacetDeclarations } from '../../../../../../../structures/blueprint';
import type { PropertyDeclaration } from '../../../../../../../structures/blueprint';
import type { SchemaSite } from '../../../../../structures/contract/types/calculator';
import { readOwnDeclarations } from '../../../../../structures/contract/utils/declarations/readOwnDeclarations';

/** The deciding declaration by the declarations that apply, null for none. A list of these never changes once a field shows it. */
type TypedBySelections = WeakMap<SchemaSite['selections'], PropertyDeclaration | null>;

/** For fields that one shape describes (`SchemaSite.hasSeveralShapes`). */
const typedOfSole: TypedBySelections = new WeakMap();

/** For fields that several shapes describe. */
const typedOfSeveral: TypedBySelections = new WeakMap();

/** Read the declaration that decides the node: those that give settings are asked first, then every other shape. */
export function readTyped({ selections, hasSeveralShapes, typedContribution }: SchemaSite): PropertyDeclaration | undefined {
  if (typedContribution !== undefined) return typedContribution?.authored.declaration;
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
