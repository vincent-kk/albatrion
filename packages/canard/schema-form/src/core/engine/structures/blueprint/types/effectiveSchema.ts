import type { BlueprintSchema } from './schema';

/** Immutable merge result: renderer hints plus the signal settlement reads. */
export interface EffectiveSchema {
  /** Frozen hints for this active set; false when a contributing schema forbids every value. */
  readonly schema: BlueprintSchema;
  /** True when the active gated types share nothing with the static accepted set. */
  readonly hasTypeConflict: boolean;
  /** Root-local identity of the declaration that first emptied the runtime type intersection. */
  readonly typeConflictDeclaration?: number;
}
