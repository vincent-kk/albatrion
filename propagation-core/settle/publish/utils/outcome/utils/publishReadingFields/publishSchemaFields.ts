import { describeSchema, readDeclarationIds } from '../../../../../blueprintInput';
import { captureFieldNodeChange } from '../../../../../../record';
import type { FieldNodeRecord } from '../../../../../../record';
import type { Reading } from '../../../../../types/engineContract/formEngine';
import type { RecordBinding } from '../../../../types/recordBinding';
import { isSameEffectiveSchema } from '../../../record/isSameEffectiveSchema';

/**
 * Install a reading's schema facts on its record (definition table R10 and the selected declaration identities) when
 * its selection differs from the reading installed last (edge, selections or kinds by identity): the effective schema,
 * the held envelope kept while equal in content (correction 14), and the identities. Both follow the selection, not the
 * reading's values, which is why they are a step of their own. One memo entry per edge holds both facts: the
 * identities are kept while the selection list is the same object, the schema while the kinds are too.
 * @param node - The record bound to the reading's lifetime.
 * @param reading - The lifetime's reading at the outcome's boundary.
 * @param previous - The reading installed last on the record; undefined for a record that installed none.
 * @param binding - The root's binding; memoizes `readDeclarationIds` and `describeSchema` by edge.
 */
export function publishSchemaFields<Self extends FieldNodeRecord<Self>>(node: Self, reading: Reading, previous: Reading | undefined, binding: RecordBinding<Self>): void {
  if (previous && previous.edge === reading.edge && previous.selections === reading.selections && previous.kinds === reading.kinds) return;
  const held = binding.schemas.get(reading.edge);
  const isSameSelection = held !== undefined && held.selections === reading.selections;
  const declarationIds = isSameSelection ? held.declarationIds : readDeclarationIds(reading.selections);
  node.__selectedDeclarationIds__ = declarationIds;
  const isHeld = isSameSelection && held.kinds === reading.kinds;
  const schema = isHeld ? held.schema : describeSchema(reading);
  if (!isHeld) binding.schemas.set(reading.edge, { selections: reading.selections, kinds: reading.kinds, schema, declarationIds });
  if (node.__schema__ !== schema && !(node.__schema__ && isSameEffectiveSchema(node.__schema__, schema)))
    node.__schema__ = captureFieldNodeChange(node, '__schema__', schema);
}
