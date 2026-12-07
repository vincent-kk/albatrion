// ownSolveInputs opens this synchronous scope and collectReachedSolution restores it in finally.
import type { PublicationField } from './PublicationField';

/** The synchronous native assembly capture of the innermost open Solve. */
export const publicationCapture: {
  current?: {
    readonly branches: WeakMap<object, Map<string, PublicationField>>;
    /** Empty positions assembled in this Solve, used by the flag change journal. */
    readonly positionChanges: Set<string>;
  };
} = {};
