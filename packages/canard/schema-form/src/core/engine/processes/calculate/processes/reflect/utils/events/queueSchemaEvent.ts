import { FieldNodeEventType } from '../../../../../../structures/record';
import type { FieldNodeRecord } from '../../../../../../structures/record';
import { isSameEffectiveSchema } from '../record/isSameEffectiveSchema';
import { packEventPayload } from './packEventPayload';
import { readPendingPrevious } from './readPendingPrevious';

/**
 * Decide the schema event of one record: its effective schema differs between the edge's endpoints.
 * A new schema object with the same effective content is not a change.
 * @param node - Live record already delivered once
 * @param mark - Records the event; a silent record counts the bit without a payload
 * @param silent - Whether no listener needs this record's payload
 */
export function queueSchemaEvent<Self extends FieldNodeRecord<Self>>(
  node: Self,
  mark: (node: Self, bit: FieldNodeEventType, payload?: unknown) => void,
  silent: boolean,
): void {
  const previous = node.__deliveryPreviousSchema__;
  if (
    !(node.__deliveryChanges__ & FieldNodeEventType.UpdateJsonSchema) ||
    previous === node.__schema__ ||
    (previous !== undefined && isSameEffectiveSchema(previous, node.__schema__))
  )
    return;
  if (silent) mark(node, FieldNodeEventType.UpdateJsonSchema);
  else
    mark(
      node,
      FieldNodeEventType.UpdateJsonSchema,
      packEventPayload(
        readPendingPrevious(
          node,
          FieldNodeEventType.UpdateJsonSchema,
          previous?.schema,
        ),
        node.__schema__.schema,
      ),
    );
}
