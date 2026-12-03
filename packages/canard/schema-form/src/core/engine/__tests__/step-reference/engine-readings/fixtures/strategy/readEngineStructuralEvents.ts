import { FieldNodeEventType } from '@/schema-form/core/surface';

import type { EngineDelivery } from '../../../../differential-probe/engine/createEngine';
import type { readPaths } from '../../../../differential-probe/engine/readPaths';

/**
 * Read synchronous schema and children notifications without rebuilding events from value deltas.
 * @param deliveries - Observed subscription callbacks in original order.
 * @param after - Current live engine paths, used to identify surviving subscriptions.
 * @param compareSchema - Whether both endpoints have comparable callback schemas.
 * @returns Observable schema paths and exact lists of delivered child paths.
 */
export function readEngineStructuralEvents(
  deliveries: readonly EngineDelivery[],
  after: ReturnType<typeof readPaths>,
  compareSchema: boolean,
) {
  const schemaEvents: string[] = [];
  const childrenEvents: [string, readonly string[] | null][] = [];
  for (const { node, path, type, children } of deliveries) {
    if (
      compareSchema &&
      after.get(path)?.node === node &&
      type & FieldNodeEventType.UpdateJsonSchema
    )
      schemaEvents.push(path);
    if (children !== undefined) childrenEvents.push([path, children]);
  }
  return {
    schemaEvents: compareSchema ? schemaEvents : undefined,
    childrenEvents,
  };
}
