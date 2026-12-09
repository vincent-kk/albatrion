import type { EngineDelivery } from '../../../../differential-probe/engine/createEngine';
import type { readPaths } from '../../../../differential-probe/engine/readPaths';

/**
 * Expand child membership notifications into pathwise liveness deliveries.
 * @param deliveries - Subscription records in callback order.
 * @param before - Live paths and child membership at entry.
 * @param after - Live paths and child membership at delivery.
 * @param changed - Endpoint liveness changes evidenced by structural notifications.
 * @returns Paths in delivery order, retaining repeated notifications.
 */
export function readLivenessDeliveries(
  deliveries: readonly EngineDelivery[],
  before: ReturnType<typeof readPaths>,
  after: ReturnType<typeof readPaths>,
  changed: ReadonlySet<string>,
): string[] {
  const paths: string[] = [];
  for (const { path, children } of deliveries) {
    if (children === undefined) continue;
    const current = children ?? [];
    const previous = before.get(path)?.children ?? [];
    const roots = [
      ...previous.filter((child) => !current.includes(child)),
      ...current.filter(
        (child) => before.get(child)?.node !== after.get(child)?.node,
      ),
    ];
    for (const candidate of changed)
      if (
        roots.some(
          (root) => candidate === root || candidate.startsWith(root + '/'),
        )
      )
        paths.push(candidate);
  }
  return paths;
}
