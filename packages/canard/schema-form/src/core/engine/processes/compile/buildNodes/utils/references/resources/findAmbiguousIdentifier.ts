import type {
  AmbiguousResourceIdentifier,
  SchemaResource,
  SchemaResourceIndex,
} from '../../../../../../structures/blueprint';

/**
 * Find a resource identifier shared by objects with different content.
 * @param index - Registrations from the authored document.
 * @param resource - Resource to check. Omit it to ask whether routing must keep all issues.
 * @returns The first collision for the resource, or any collision for the document-wide query.
 */
export const findAmbiguousIdentifier = (
  index: SchemaResourceIndex,
  resource?: SchemaResource,
): AmbiguousResourceIdentifier | undefined => {
  const { ambiguousIdentifiers } = index;
  if (!ambiguousIdentifiers) return undefined;
  if (resource === undefined) return ambiguousIdentifiers.values().next().value;
  if (index.registrations.has(resource.schemaPath))
    return ambiguousIdentifiers.get(resource.uri);
  return undefined;
};
