import type { FieldNodeRecord, Publication } from '../../../../../../structures/record';
import { hasChangedEndpointValue } from '../readings/hasChangedEndpointValue';
import type { DeliveryInputScreen } from '../../types/deliveryInputScreen';

/**
 * Decide refresh once for a live field using reset scope and the reading shown by its input.
 * @param node - Record whose final reading has been published.
 * @param delivery - Closed delivery with all reset and changed records.
 * @param screen - Facts for any current or remembered input emission.
 * @returns Whether the engine requests input refresh at this delivery.
 */
export function shouldRequestInputRefresh<Self extends FieldNodeRecord<Self>>(
  node: Self,
  delivery: Publication<Self>,
  screen: DeliveryInputScreen<Self> | undefined,
): boolean {
  return (
    node.__isDeliveryInitialized__ &&
    (delivery.resetNodes?.has(node) === true ||
      (screen
        ? screen.touched && screen.readingDiffers
        : delivery.changedNodes.has(node) && hasChangedEndpointValue(node)))
  );
}
