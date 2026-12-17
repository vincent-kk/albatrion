import type { FieldNodeRecord, Publication } from '../../../../../../../structures/record';
import type { FormEngine } from '../../../../../structures/contract/types/formEngine';
import type { SettledOutcome } from '../../../../../structures/contract/types/operationOutcome';
import type { PublishedLifetimes } from '../../../types/publishedLifetimes';
import type { RecordBinding } from '../../../../../structures/binding/types/recordBinding';
import { installLifetimeReading } from './publishLifetimeReadings/installLifetimeReading';

/**
 * Install the readings of one outcome (phases P3 and P4), by the outcome's single promise and with no sort:
 * the entering lifetimes first, `arrivals` in list order (parent before child, so a parent's record exists when its
 * child is bound) then `reloads`, then `readingChanges` in list order; a lifetime that entered and also changed is
 * installed once, as entering.
 * @param engine - The engine at the outcome's boundary.
 * @param outcome - The settled outcome.
 * @param binding - The root's binding; gains records and installed readings.
 * @param delivery - The publication being assembled.
 * @returns The published records and readings by index, and the indexes whose child list changed.
 */
export function publishLifetimeReadings<Self extends FieldNodeRecord<Self>>(engine: FormEngine, outcome: SettledOutcome, binding: RecordBinding<Self>, delivery: Publication<Self>): PublishedLifetimes<Self> {
  const published: PublishedLifetimes<Self> = { nodes: [], readings: [], relinked: [] };
  for (const ref of outcome.arrivals) installLifetimeReading(engine, ref, true, binding, delivery, published);
  for (const ref of outcome.reloads) installLifetimeReading(engine, ref, true, binding, delivery, published);
  for (const ref of outcome.readingChanges) installLifetimeReading(engine, ref, false, binding, delivery, published);
  return published;
}
