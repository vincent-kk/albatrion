import type { DeclarationKey } from '../../types/address';

/** Bound formula whose returned shape can require further discovery. */
export interface FormulaOrigin {
  /** Field where the proposal was made. */
  readonly pointer: string;
  /** Authored declaration that produced the proposal. */
  readonly declaration: DeclarationKey;
  /** Authored order of the supplying formula. */
  readonly order?: readonly number[];
}

/** Array layout currently available and the extent requested by a complete projection. */
export interface ArrayProjection {
  /** Installed or previously discovered positions known to the current graph. */
  readonly boundLength: number;
  /** Number of positions supplied by the calculation, excluding missing fixed prefix places. */
  readonly requestedLength: number;
  /** Whether a selected declaration supplies a template beyond the fixed prefix. */
  readonly hasRepeatedItems: boolean;
  /** Formula which provided the new extent, when computed. */
  readonly origin?: FormulaOrigin;
}
