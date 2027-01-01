import type { PropertyDeclaration } from '../../../../../../structures/blueprint';

/** Tell whether a declaration writes a `type`. Kinds that only a structure or a literal implies restrict no other declaration. */
export const statesType = ({ schema, ownTypes }: PropertyDeclaration): boolean =>
  typeof schema === 'object' && schema.type !== undefined && ownTypes !== undefined;
