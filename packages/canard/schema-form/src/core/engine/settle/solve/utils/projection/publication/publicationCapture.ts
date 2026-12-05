// ownSolveInputs opens this synchronous scope and collectReachedSolution restores it in finally.
import type { PublicationField } from './PublicationField';
import type { ProjectedField } from '../../../types/projectedField';

/** The synchronous native assembly capture of the innermost open Solve. */
export const publicationCapture: {
  current?: {
    readonly branches: WeakMap<object, Map<string, PublicationField>>;
    readonly readNativeInputs: (field: ProjectedField) => PublicationField['native'];
    hasNativeObservations: boolean;
  };
} = {};
