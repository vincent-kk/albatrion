import { NODE_STRATEGY_BRANCH } from '@/schema-form/constants/fieldNodeStrategies';
import { SCHEMA_TYPE_OBJECT } from '@/schema-form/constants/jsonSchemaTypes';

import { readEffectiveSchema } from '../../../schema/readEffectiveSchema';
import { captureFieldNodeChange } from '../../../../../../../../structures/record';
import type { FieldNodeRecord } from '../../../../../../../../structures/record';
import type { Calculator, Reading } from '../../../../../../structures/contract/types/calculator';
import type { RecordBinding } from '../../../../../../structures/binding/types/recordBinding';
import { markJsonSchemaStale } from '../../../record/markJsonSchemaStale';
import { keepShownSchema } from '../../../record/shownSchemas';
import { omitProperties } from '../../../schema/omitProperties';
import { holdSchema } from './publishSchemaFields/holdSchema';
import { keepCoveredPlaces } from './publishSchemaFields/keepCoveredPlaces';
import { listCoveredPlaces } from './publishSchemaFields/listCoveredPlaces';
import { isSameEffectiveSchema } from '../../../record/isSameEffectiveSchema';

/**
 * Install a reading's schema facts on its record (`readEffectiveSchema` and `readDeclarationIds` of its `SchemaSite`) when
 * its selection differs from the reading installed last (edge, selections, kinds or the rows that are not there, by identity): the effective schema,
 * the held envelope kept while equal in content, and the identities. An object with fields leaves its `properties` to them
 * (`readFieldNodeJsonSchema`), so a change of them is no change of the object. A tuple leaves the places that have a row to
 * the rows in the same way, and what changed there shows once the row left. Both follow the selection, not the
 * reading's values. One memo entry per canonical selection holds the settings and the identities until the next form reset.
 * @param node - The record bound to the reading's lifetime.
 * @param reading - The lifetime's reading at the outcome's boundary.
 * @param previous - The reading installed last on the record; undefined for a record that installed none.
 * @param engine - The engine at the outcome's boundary, which tells where the rows of a tuple stand.
 * @param binding - The root's binding; memoizes `readDeclarationIds` and `readOwnSchema` by selection.
 */
export function publishSchemaFields<Self extends FieldNodeRecord<Self>>(node: Self, reading: Reading, previous: Reading | undefined, engine: Calculator, binding: RecordBinding<Self>): void {
  const held = binding.schemas.get(reading.selections);
  // A row that leaves a tuple uncovers what changed at its place while it stood there, though nothing is selected anew.
  const isTuple = !!reading.absentRows?.tupleLength;
  if (held && previous && (!isTuple || previous.childRefs === reading.childRefs) && previous.edge === reading.edge && previous.selections === reading.selections && previous.kinds === reading.kinds && previous.absentRows === reading.absentRows) return;
  const own = held ?? holdSchema(binding, reading, node.blueprintNode);
  node.__selectedDeclarationIds__ = own.declarationIds;
  const effective = reading.absentRows ? readEffectiveSchema(reading, (site) => holdSchema(binding, site).schema) : own.schema;
  const schema = node.behavior.type === SCHEMA_TYPE_OBJECT && reading.strategy === NODE_STRATEGY_BRANCH ? omitProperties(effective) : effective;
  const hasAuthoredProperties = schema !== effective;
  if (hasAuthoredProperties !== node.__hasAuthoredProperties__) {
    node.__hasAuthoredProperties__ = hasAuthoredProperties;
    markJsonSchemaStale(node);
  }
  const compared = previous && isTuple ? keepCoveredPlaces(node.__schema__, schema, listCoveredPlaces(engine, reading)) : schema;
  // What a new record starts with is no reading, and keeping it would let the order of the keys tell how the form got here.
  if (node.__schema__ === schema || (previous && isSameEffectiveSchema(node.__schema__, compared))) return;
  keepShownSchema(node);
  node.__schema__ = captureFieldNodeChange(node, '__schema__', schema);
  markJsonSchemaStale(node);
}
