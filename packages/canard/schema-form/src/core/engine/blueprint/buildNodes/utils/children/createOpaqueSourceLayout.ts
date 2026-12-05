import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import type { ReferenceContext } from '../../../types/analysis';
import type { BlueprintNode, StoredSourceAddress } from '../../../types/node';
import { createReferenceResolver } from '../references/createReferenceResolver';

/** An authored object or a fragment at a fixed resource-relative location. */
interface Location {
  /** Raw schema record retained without interpreting validation constraints. */
  readonly schema: Readonly<Record<string, unknown>>;
  /** Pointer within the original form document. */
  readonly path: string;
  /** A fragment's derived control addresses the children it introduces. */
  readonly fragment?: true;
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
                ...(scope === 'fragment' && { fragment: true as const }),
              },
            ]
          : [],
      ),
    ));

  /** Index one authored shape, sharing its fixed edges across concrete occurrences. */
  function build(locations: readonly Location[]): StoredSourceAddress {
    const key = JSON.stringify(
      locations.map(({ path, fragment }) => [path, fragment]),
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
    const address: StoredSourceAddress = {
      isDerived: declarations.some(
        ({ schema, fragment }) => !fragment && derives(schema.controls),
      ),
      child(token) {
        const part = typeof token === 'number' ? Math.min(token, fixed) : token;
        if (children.has(part)) return children.get(part);
        const inputs: Location[] = [];
        let addressed = false;
        for (const declaration of declarations) {
          const location = readChild(declaration, part);
          if (location) {
            inputs.push(location);
            addressed ||=
              declaration.fragment === true &&
              derives(declaration.schema.controls);
          }
          if (typeof part === 'string')
            addressed ||= receivesDerived(declaration.schema, part);
        }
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
    const { schema, path, fragment } = location;
    const key = JSON.stringify([path, fragment]);
    if (visited.has(key)) return;
    visited.add(key);
    declarations.push(location);
    if (typeof schema.$ref === 'string') {
      resolve ??= createReferenceResolver(rootSchema, resourceIndex);
      const target = resolve(schema.$ref, path);
      if (target && isPlainObject(target.schema))
        expand(
          { schema: target.schema, path: target.schemaPath, fragment },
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
                fragment: true,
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
            fragment: true,
          },
          visited,
          declarations,
        );
    }
  }
}

/** True when a controls object supplies a formula instead of clearing one. */
function derives(controls: unknown): boolean {
  return isPlainObject(controls) && controls.derived !== undefined;
}

/** Read a schema child according to the kind and position of its data address. */
function readChild(
  { schema, path }: Location,
  part: string | number,
): Location | undefined {
  if (typeof part === 'string') {
    const child =
      isPlainObject(schema.properties) &&
      hasOwnProperty(schema.properties, part)
        ? schema.properties[part]
        : undefined;
    return isPlainObject(child)
      ? {
          schema: child,
          path: appendSegment(appendSegment(path, 'properties'), part),
        }
      : undefined;
  }
  const legacy = schema.prefixItems === undefined && isArray(schema.items);
  const prefix = legacy ? schema.items : schema.prefixItems;
  if (isArray(prefix) && part < prefix.length) {
    const child = prefix[part];
    return isPlainObject(child)
      ? {
          schema: child,
          path: appendSegment(
            appendSegment(path, legacy ? 'items' : 'prefixItems'),
            part,
          ),
        }
      : undefined;
  }
  const keyword = legacy ? 'additionalItems' : 'items';
  const item = schema[keyword];
  return isPlainObject(item)
    ? { schema: item, path: appendSegment(path, keyword) }
    : undefined;
}

/** Bind named controls and virtual tuple controls to real property addresses. */
function receivesDerived(schema: Location['schema'], part: string): boolean {
  const { controls, options } = schema;
  const groups =
    isPlainObject(options) && isPlainObject(options.virtual)
      ? Object.entries(options.virtual).filter(
          ([, group]) =>
            isPlainObject(group) &&
            isArray(group.fields) &&
            group.fields.includes(part),
        )
      : [];
  if (
    groups.some(([, group]) => isPlainObject(group) && derives(group.controls))
  )
    return true;
  return (
    isPlainObject(controls) &&
    isArray(controls.fields) &&
    controls.fields.some((entry) => {
      if (!isPlainObject(entry) || !derives(entry.controls)) return false;
      const { targets } = entry;
      return (
        isArray(targets) &&
        (targets.includes(part) ||
          groups.some(([name]) => targets.includes(name)))
      );
    })
  );
}
