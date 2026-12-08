import type { InstanceId } from '../../../types/address';
import type { FieldReading } from '../../../types/solvedState';
import type { ReadingAttachments } from '../../../utils/readings/compareFieldReading';

/** The one thing held per lifetime: its published reading and the attachments published with it. */
export interface FieldResult {
  readonly reading: FieldReading;
  readonly attachments?: ReadingAttachments;
}

/**
 * The second member of each result, keyed by the reading itself: a reset scope hands the preceding
 * view to the next Solve as another map, and the held reading still finds its attachments there.
 */
const attachmentsByReading = new WeakMap<FieldReading, ReadingAttachments>();

/**
 * Read the result a view holds for a lifetime; the keep decision and every merge read through it.
 * @param fields - A view's fields, or the filtered map a reset scope hands on; absent before a first view
 * @param instance - A lifetime
 * @returns The reading and its attachments, or undefined when the lifetime is not live there
 */
export function readFieldResult(
  fields: ReadonlyMap<InstanceId, FieldReading> | undefined,
  instance: InstanceId,
): FieldResult | undefined {
  const reading = fields?.get(instance);
  if (!reading) return undefined;
  const attachments = attachmentsByReading.get(reading);
  return attachments ? { reading, attachments } : { reading };
}

/**
 * Hold a published result so a later Solve reads it whole. A result without attachments holds
 * nothing beyond its reading.
 * @param result - The reading the view publishes and the attachments published with it
 */
export function holdFieldResult({ reading, attachments }: FieldResult): void {
  if (attachments) attachmentsByReading.set(reading, attachments);
}
