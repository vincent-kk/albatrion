import type { PropertyDeclaration } from '../../../blueprint';

/** Authored contribution with a concrete host for child-addressed controls. */
export interface BoundDeclaration extends PropertyDeclaration {
  /** Bound parent pointer for controls declared on an owner rather than this field. */
  readonly controlHost?: string;
}
