import type { BlueprintSchema } from './schema';

/** One embedded schema resource, addressed by its resolved identifier. */
export interface SchemaResource {
  /** Resource object as authored. */
  readonly schema: BlueprintSchema;
  /** Canonical pointer to the resource root. */
  readonly schemaPath: string;
  /** Normalized absolute identifier used as the reference base. */
  readonly uri: string;
}
/** Sparse resource and dialect entries for one authored document. */
export interface SchemaResourceIndex {
  /** The root resource, with a synthetic URI when the root has no identifier. */
  readonly root: SchemaResource;
  /** Resource addresses for URI references. */
  readonly resources: ReadonlyMap<string, SchemaResource>;
  /** Authored positions that establish a resource. */
  readonly registrations: ReadonlyMap<string, SchemaResource>;
  /** Explicit dialect declarations recognized during resource discovery. */
  readonly dialects: ReadonlyMap<string, string>;
}
