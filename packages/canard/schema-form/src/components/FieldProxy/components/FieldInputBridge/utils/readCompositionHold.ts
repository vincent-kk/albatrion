import type {
  FieldNodeInputLifetime,
  readFieldNodeRefreshCause,
} from '@/schema-form/core';

/** String awaiting the Refresh from its direct write at this position. */
export interface CompositionEmission {
  /** Raw input lifetime that accepted the emission. */
  lifetime: FieldNodeInputLifetime;
  /** Next Refresh revision that can deliver the result of this write. */
  revision: number;
  /** Complete text the input emitted. */
  text: string;
}

/**
 * Keep a composing position's text when its latest direct emission alone rewrites the string reading.
 * @param emission - Latest string staged during this position's composition.
 * @param cause - Origin and revision of the delivered Refresh, or null for an external cause.
 * @param selection - Committed lifetime of this input position, when present.
 * @param reading - Settled field value for the delivery.
 * @returns The emitted text to hold, or undefined to deliver the field reading.
 */
export function readCompositionHold(
  emission: CompositionEmission | undefined,
  cause: ReturnType<typeof readFieldNodeRefreshCause>,
  selection: FieldNodeInputLifetime | null | undefined,
  reading: unknown,
): string | undefined {
  return emission &&
    cause?.lifetime === emission.lifetime &&
    cause.revision === emission.revision &&
    selection === emission.lifetime &&
    typeof reading === 'string' &&
    reading !== emission.text
    ? emission.text
    : undefined;
}
