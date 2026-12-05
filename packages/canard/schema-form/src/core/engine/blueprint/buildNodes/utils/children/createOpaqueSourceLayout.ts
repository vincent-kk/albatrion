import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import type { ReferenceContext } from '../../../types/analysis';
import type { BlueprintNode, StoredSourceAddress } from '../../../types/node';
import { hasStoredDerivation } from '../../../utils/features/hasStoredDerivation';
import { readStoredChildEdge } from '../../../utils/features/readStoredChildEdge';
import type { StoredDerivation } from '../../../utils/features/storedDerivation';
import { targetsStoredChild } from '../../../utils/features/targetsStoredChild';
import { readOpaqueVirtualGroups } from './utils/readOpaqueVirtualGroups';
import { createReferenceResolver } from '../references/createReferenceResolver';

/** An authored object or a fragment at a fixed resource-relative location. */
interface Location extends StoredDerivation {
  /** Pointer within the original form document. */
  readonly path: string;
}

/** Structural keywords whose declarations contribute at the same data address. */
const alternatives = ['allOf', 'anyOf', 'oneOf'] as const;

/**
 * Compile the source address filter below a template that never projects children.
 * @param context - Resolver inputs from the containing analysis.
 * @param host - Terminal schema with its existing, validated host declarations.
 * @returns A getter for the finite, lazily traversed source layout.
 */
export function createOpaqueSourceLayout(
  context: ReferenceContext,
  host: BlueprintNode,
): () => StoredSourceAddress {
  const { schema: rootSchema, resourceIndex } = context;
  const templates = new Map<string, StoredSourceAddress>();
  let resolve: ReturnType<typeof createReferenceResolver> | undefined;
  let root: StoredSourceAddress | undefined;
  return () =>
    (root ??= build(
      host.declarations.flatMap(({ schema, schemaPath, scope }) =>
        isPlainObject(schema)
          ? [
              {
                schema,
                path: schemaPath,
                isFragment: scope === 'fragment',
              },
            ]
          : [],
      ),
    ));

  /** Index one authored shape, sharing its fixed edges across concrete occurrences. */
  function build(locations: readonly Location[]): StoredSourceAddress {
    const key = JSON.stringify(
      locations.map(({ path, isFragment }) => [path, isFragment]),
    );
    const cached = templates.get(key);
    if (cached) return cached;
    const declarations: Location[] = [];
    const visited = new Set<string>();
    for (const location of locations) expand(location, visited, declarations);
    const fixed = declarations.reduce((length, { schema }) => {
      const prefix =
        schema.prefixItems ?? (isArray(schema.items) ? schema.items : []);
      return Math.max(length, isArray(prefix) ? prefix.length : 0);
    }, 0);
    const children = new Map<string | number, StoredSourceAddress>();
    const groups = readOpaqueVirtualGroups(declarations);
    const address: StoredSourceAddress = {
      isDerived: declarations.some(
        ({ schema, isFragment }) => !isFragment && hasStoredDerivation(schema.controls),
      ),
      child(token) {
        const part = typeof token === 'number' ? Math.min(token, fixed) : token;
        if (children.has(part)) return children.get(part);
        const inputs: Location[] = [];
        for (const declaration of declarations) {
          const location = readChild(declaration, part);
          if (location) inputs.push(location);
        }
        const addressed = targetsStoredChild(declarations, part, groups);
        const shape = inputs.length ? build(inputs) : undefined;
        const child =
          shape && addressed ? { ...shape, isDerived: true } : shape;
        if (child) children.set(part, child);
        return child;
      },
    };
    templates.set(key, address);
    return address;
  }

  /** Gather same-address declarations, resolving a reference in its authored resource. */
  function expand(
    location: Location,
    visited: Set<string>,
    declarations: Location[],
  ): void {
    const { schema, path, isFragment } = location;
    const key = JSON.stringify([path, isFragment]);
    if (visited.has(key)) return;
    visited.add(key);
    declarations.push(location);
    if (typeof schema.$ref === 'string') {
      resolve ??= createReferenceResolver(rootSchema, resourceIndex);
      const target = resolve(schema.$ref, path);
      if (target && isPlainObject(target.schema))
        expand(
          { schema: target.schema, path: target.schemaPath, isFragment },
          visited,
          declarations,
        );
    }
    for (const keyword of alternatives) {
      const branches = schema[keyword];
      if (isArray(branches))
        for (const [position, branch] of branches.entries())
          if (isPlainObject(branch))
            expand(
              {
                schema: branch,
                path: appendSegment(appendSegment(path, keyword), position),
                isFragment: true,
              },
              visited,
              declarations,
            );
    }
    for (const keyword of ['then', 'else'] as const) {
      const branch = schema[keyword];
      if (isPlainObject(branch))
        expand(
          {
            schema: branch,
            path: appendSegment(path, keyword),
            isFragment: true,
          },
          visited,
          declarations,
        );
    }
  }
}

/**
 * Read a schema child with its original reference location.
 * @param owner - Authored declaration with its original JSON Pointer.
 * @param part - Literal property or fixed/repeated array position.
 * @returns Child contributor when the edge has authored schema data.
 */
function readChild(owner: Location, part: string | number): Location | undefined {
  const edge = readStoredChildEdge(owner.schema, part);
  if (!edge || !isPlainObject(edge.schema)) return;
  const location = appendSegment(owner.path, edge.keyword);
  return {
    schema: edge.schema,
    path: edge.key === undefined ? location : appendSegment(location, edge.key),
    isFragment: false,
  };
}
