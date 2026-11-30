import type { FieldNodeRecord, Publication } from '../../../../record';
import { sameModelValue } from '../../../utils/readings/sameModelValue';

/**
 * Name the fields whose stored source at the end of the boundary is, by content, their own input's last emission:
 * the value it wrote, or the copy of the value it relayed when its relay record still sits at the relayed path.
 * Written and relayed emissions are judged by the same comparison.
 * @param context - Closed boundary holding the stored sources and written values its members kept
 * @returns Paths whose input shows what the field stores, so it is asked no refresh
 */
export function readOwnEmissions<Self extends FieldNodeRecord<Self>>(
  context: Publication<Self>,
): ReadonlySet<string> {
  const emissions: [path: string, value: unknown][] = [
    ...context.writtenEmissions,
  ];
  for (const relay of context.root.runtime.inputRelays ?? [])
    if (relay.node.path === relay.path)
      emissions.push([relay.path, relay.value]);
  const own = new Set<string>();
  for (const [path, emitted] of emissions)
    if (
      context.emissionSources.has(path) &&
      sameModelValue(context.emissionSources.get(path), emitted)
    )
      own.add(path);
  return own;
}
