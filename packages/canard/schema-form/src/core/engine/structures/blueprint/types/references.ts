import type { BlueprintSchema } from './schema';

/** One embedded schema resource, addressed by its resolved identifier. */
export interface SchemaResource {
  /** Resource object as authored. */
  readonly schema: BlueprintSchema;
  /** Canonical pointer to the resource root. */
  readonly schemaPath: string;
  /** Normalized absolute identifier used as the reference base. */
  readonly uri: string;
  /** The first name on the way to the resource that a schema address cannot hold (`isReservedPercentName`). */
  readonly reservedName?: string;
}
/** Two objects with different content registering one normalized resource address. */
export interface AmbiguousResourceIdentifier {
  /** Normalized address shared by the objects. */
  readonly identifier: string;
  /** Canonical path of the conflicting registration. */
  readonly schemaPath: string;
  /** Canonical path of the registration it conflicts with. */
  readonly previousSchemaPath: string;
}

/** Sparse resource and identifier entries for one authored document. */
export interface SchemaResourceIndex {
  /** The root resource, with a synthetic URI when the root has no identifier. */
  readonly root: SchemaResource;
  /** Resource addresses for URI references. */
  readonly resources: ReadonlyMap<string, SchemaResource>;
  /** First conflict per address whose registered objects differ in content. */
  readonly ambiguousIdentifiers?: ReadonlyMap<
    string,
    AmbiguousResourceIdentifier
  >;
  /** Authored positions that establish a resource. */
  readonly registrations: ReadonlyMap<string, SchemaResource>;
  /** Identifiers in excluded locations or read without establishing a resource. */
  readonly unregisteredIdentifiers: ReadonlyMap<
    string,
    'unread' | 'non-resource'
  >;
}
