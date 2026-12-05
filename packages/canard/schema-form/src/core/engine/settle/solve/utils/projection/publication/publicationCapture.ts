import type { PublicationField } from './PublicationField';

/** The synchronous native assembly capture of the innermost open Solve. */
export const publicationCapture: {
  current?: WeakMap<object, ReadonlyMap<string, PublicationField>>;
} = {};
