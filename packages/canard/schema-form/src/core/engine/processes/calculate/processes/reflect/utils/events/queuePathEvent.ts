import { FieldNodeEventType } from '../../../../../../structures/record';
import type { FieldNodeRecord } from '../../../../../../structures/record';
import { packEventPayload } from './packEventPayload';
import { readPendingPrevious } from './readPendingPrevious';

/**
 * Decide the path event of one record: its address differs between the edge's endpoints.
 * @param node - Live record already delivered once
 * @param mark - Records the event; a silent record counts the bit without a payload
 * @param silent - Whether no listener needs this record's payload
 */
export function queuePathEvent<Self extends FieldNodeRecord<Self>>(
  node: Self,
  mark: (node: Self, bit: FieldNodeEventType, payload?: unknown) => void,
  silent: boolean,
): void {
  if (
    !(node.__deliveryChanges__ & FieldNodeEventType.UpdatePath) ||
    node.__deliveryPreviousPath__ === node.path
  )
    return;
  if (silent) mark(node, FieldNodeEventType.UpdatePath);
  else
    mark(
      node,
      FieldNodeEventType.UpdatePath,
      packEventPayload(
        readPendingPrevious(
          node,
          FieldNodeEventType.UpdatePath,
          node.__deliveryPreviousPath__,
        ),
        node.path,
      ),
    );
}
