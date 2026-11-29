import type { Overlay } from '../types';

/** Marker for a repeated array item in an authored path. */
export const REPEATED_ITEM = Symbol('repeated item');

/** A contribution bound to one direct edge of the template that stores it. */
export interface TargetOverlay extends Overlay {
  /** Child name, repeated item edge, or null when this targets its own host. */
  targetName: string | typeof REPEATED_ITEM | null;
  /** Number of enclosing fields to the first condition’s authored host. */
  ownerClimb: number;
  /** Whether this contribution declares the addressed slot itself. */
  admitsField: boolean;
}

/**
 * Identify the target binding produced by the schema compiler.
 * @param overlay - A statically addressed contribution.
 * @returns True when the contribution carries a named edge.
 */
export function isTargetOverlay(overlay: Overlay): overlay is TargetOverlay {
  return 'targetName' in overlay;
}
