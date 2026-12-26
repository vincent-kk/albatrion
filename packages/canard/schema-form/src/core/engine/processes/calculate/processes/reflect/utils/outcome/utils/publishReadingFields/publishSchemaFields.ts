import { readEffectiveSchema } from '../../../schema/readEffectiveSchema';
import { readDeclarationIds } from '../../../schema/readDeclarationIds';
import { captureFieldNodeChange } from '../../../../../../../../structures/record';
import type { FieldNodeRecord } from '../../../../../../../../structures/record';
import type { Reading } from '../../../../../../structures/contract/types/calculator';
import type { RecordBinding } from '../../../../../../structures/binding/types/recordBinding';
import { isSameEffectiveSchema } from '../../../record/isSameEffectiveSchema';

/**
 * Install a reading's schema facts on its record (`readEffectiveSchema` and `readDeclarationIds` of its `SchemaSite`) when
 * its selection differs from the reading installed last (edge, selections or kinds by identity): the effective schema,
 * the held envelope kept while equal in content, and the identities. Both follow the selection, not the
 * reading's values. One memo entry per canonical selection holds both facts until the next form reset.
 * @param node - The record bound to the reading's lifetime.
 * @param reading - The lifetime's reading at the outcome's boundary.
 * @param previous - The reading installed last on the record; undefined for a record that installed none.
 * @param binding - The root's binding; memoizes `readDeclarationIds` and `readEffectiveSchema` by selection.
 */
export function publishSchemaFields<Self extends FieldNodeRecord<Self>>(node: Self, reading: Reading, previous: Reading | undefined, binding: RecordBinding<Self>): void {
  const held = binding.schemas.get(reading.selections);
  if (held && previous && previous.edge === reading.edge && previous.selections === reading.selections && previous.kinds === reading.kinds) return;
  const declarationIds = held?.declarationIds ?? readDeclarationIds(reading.selections);
  node.__selectedDeclarationIds__ = declarationIds;
  const schema = held?.schema ?? readEffectiveSchema(reading);
  if (!held) binding.schemas.set(reading.selections, { schema, declarationIds });
  if (node.__schema__ !== schema && !(node.__schema__ && isSameEffectiveSchema(node.__schema__, schema)))
    node.__schema__ = captureFieldNodeChange(node, '__schema__', schema);
}
