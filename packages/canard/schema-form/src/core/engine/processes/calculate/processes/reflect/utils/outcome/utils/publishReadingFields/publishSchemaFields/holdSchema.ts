import type { BlueprintNode } from '../../../../../../../../../structures/blueprint';
import type { RecordBinding } from '../../../../../../../structures/binding/types/recordBinding';
import type { SchemaSite } from '../../../../../../../structures/contract/types/calculator';
import type { FieldNodeRecord } from '../../../../../../../../../structures/record';
import { readDeclarationIds } from '../../../../schema/readDeclarationIds';
import { readOwnSchema } from '../../../../schema/readOwnSchema';

/** What one selection says, for every field and row it is the selection of. */
type HeldSchema = NonNullable<
  ReturnType<RecordBinding<never>['schemas']['get']>
>;

/**
 * Read the settings and the identities of a selection, once until the next form reset.
 * @param binding - The root's binding, which keeps them.
 * @param site - The schema facts of a field, or of a row that is not there.
 * @param row - The row that the record of the field is bound to; absent for a row that is not there.
 */
export function holdSchema<Self extends FieldNodeRecord<Self>>(
  { schemas }: Pick<RecordBinding<Self>, 'schemas'>,
  site: SchemaSite,
  row?: BlueprintNode,
): HeldSchema {
  const known = schemas.get(site.selections);
  if (known) return known;
  const held = {
    schema: readOwnSchema(site, row),
    declarationIds: readDeclarationIds(site.selections),
  };
  schemas.set(site.selections, held);
  return held;
}
