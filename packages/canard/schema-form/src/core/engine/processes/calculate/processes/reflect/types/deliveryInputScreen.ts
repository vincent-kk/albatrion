import type { FieldNodeInputEmission, FieldNodeInputLifetime } from '../../../../../structures/record';

/** Observations of mounted inputs with an emission before or during a chain. */
export interface DeliveryInputScreen<Self> {
  /** Whether the chain addressed this field or changed one of its readings. */
  touched: boolean;
  /** Sole mounted emitter when every touch that contributed belongs to it. */
  cause: FieldNodeInputLifetime | null;
  /** Whether an unheld emission shows something different from the final reading. */
  readingDiffers: boolean;
  /** Emissions to release if publication replaces the shown reading. */
  unheld?: FieldNodeInputEmission<Self>[];
}

