import type { FieldReading } from '../../../types/solvedState';
import type { ReadingAttachments } from '../../../utils/readings/compareFieldReading';

/**
 * The attachments published with each attached reading. The keep decision of the next Solve reads
 * the held reading's entry, so a kept reading publishes the attachments it was published with.
 * Keyed by the reading itself: a reset scope hands the preceding view to the next Solve as another
 * map, and the held reading still finds its entry there.
 */
export const readingAttachments = new WeakMap<FieldReading, ReadingAttachments>();
