import {
  NODE_STRATEGY_TERMINAL,
} from '@/schema-form/constants/fieldNodeStrategies';

import type { FieldNodeRecord, Publication } from '../../../../../../../../structures/record';
import type { Reading } from '../../../../../../structures/contract/types/formEngine';
import { collectNonJsonPaths } from '../../../warnings/collectNonJsonPaths';
import { queueWholeValueWarning } from '../../../warnings/queueWholeValueWarning';

/**
 * Warn about a retained whole value a JSON round trip cannot keep (product `publishMisfitReadings.ts:132-142`): in
 * development, a published terminal lifetime whose source changed in this publication and is a non-null object or array
 * gets one NON_JSON_WHOLE_VALUE warning at its address naming up to eight inner paths; the value is kept. A changed
 * source changes the reading, so every lifetime of `sourceChanges` is among the published ones.
 * @param node - A record this outcome installed.
 * @param reading - The reading it installed.
 * @param delivery - The publication being assembled, after the source-changes step filled `changedSource`.
 */
export function queueNonJsonWarning<Self extends FieldNodeRecord<Self>>(node: Self, { strategy, source }: Reading, delivery: Publication<Self>): void {
  if (strategy !== NODE_STRATEGY_TERMINAL || source === null || typeof source !== 'object' || !delivery.changedSource.has(node.path) || process.env.NODE_ENV === 'production') return;
  const innerPaths = collectNonJsonPaths(source, node.path);
  if (innerPaths.length) queueWholeValueWarning(delivery.root.runtime, node.path, innerPaths);
}
