import type { Dictionary, Optional } from '@aileron/declare';

import type { SchemaTypeName } from '../../../../structures/blueprint';

/** Owned accumulation fields; opaque authored keywords retain their original values. */
export interface EffectiveSchemaFields extends Record<string, unknown> {
  /** Arrays registered only after their owner creates them. */
  required?: readonly unknown[];
  allOf?: readonly unknown[];
  enum?: readonly unknown[];
  /** Controls envelope created by the hint accumulator. */
  controls?: Dictionary<unknown>;
}

/** Private accumulation state; authored schema objects are never mutation targets. */
export interface EffectiveSchemaState {
  /** Fresh result receiving only renderer hints and standard constraints. */
  readonly schema: EffectiveSchemaFields;
  /** Distinct patterns in authored order, finalized into pattern plus allOf. */
  readonly patterns: string[];
  /** Only competing presentation groups need a second pass in single-setting order. */
  hasMultiplePresentations?: true;
  /** Accepted type intersection, including null; absent for virtual nodes. */
  allowedTypes: Optional<readonly SchemaTypeName[]>;
  /** A conflicting const stays impossible even when later constants are added. */
  hasConflictingConst: boolean;
  /** Empty type intersections belong to settlement and surface as `hasTypeConflict`. */
  hasConflictingType: boolean;
  /** Identity of the first runtime contribution that empties the accepted type set. */
  typeConflictDeclaration?: number;
}
