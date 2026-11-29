import { hasOwnProperty } from '@winglet/common-utils/lib';

import { append } from '../append';
import { isRecord } from '../isRecord';
import { same } from '../same';
import type { Schema } from '../types';
import type { ReferenceTarget, localReferences } from './localReferences';

/**
 * Gather the tag values that satisfy all static constraints of one union branch.
 * @param branch - Branch schema and its original location.
 * @param name - Field explicitly chosen as the discriminator.
 * @param resolve - Local reference lookup.
 * @returns The tag intersection, or undefined if the branch names no tag values.
 */
export function readDiscriminatorValues(
  branch: ReferenceTarget,
  name: string,
  resolve: ReturnType<typeof localReferences>,
): unknown[] | undefined {
  let values: unknown[] | undefined;
  for (const { schema, schemaPath } of staticParts(branch, resolve))
    if (
      isRecord(schema.properties) &&
      hasOwnProperty(schema.properties, name)
    ) {
      const tag = schema.properties[name];
      if (!isRecord(tag)) continue;
      for (const { schema: property } of staticParts(
        {
          schema: tag,
          schemaPath: append(append(schemaPath, 'properties'), name),
        },
        resolve,
      )) {
        const literals: unknown[][] = [];
        if (hasOwnProperty(property, 'const')) literals.push([property.const]);
        if (Array.isArray(property.enum)) literals.push(property.enum);
        for (const accepted of literals)
          values =
            values === undefined
              ? [...accepted]
              : values.filter((value) =>
                  accepted.some((candidate) => same(value, candidate)),
                );
      }
    }
  return values;
}

/**
 * Traverse references and allOf without selecting conditional constraints.
 * @param part - Nonconditional schema and source pointer.
 * @param resolve - Local reference lookup.
 * @param visited - Positions already expanded through this static conjunction.
 * @returns Original parts in reference and allOf collection order.
 */
function staticParts(
  part: ReferenceTarget,
  resolve: ReturnType<typeof localReferences>,
  visited = new Set<string>(),
): ReferenceTarget[] {
  if (visited.has(part.schemaPath)) return [];
  visited.add(part.schemaPath);
  const { schema, schemaPath } = part;
  const parts = [part];
  if (typeof schema.$ref === 'string')
    parts.push(
      ...staticParts(resolve(schema.$ref, schemaPath), resolve, visited),
    );
  if (Array.isArray(schema.allOf))
    for (const [index, entry] of schema.allOf.entries())
      if (isRecord(entry))
        parts.push(
          ...staticParts(
            {
              schema: entry,
              schemaPath: append(append(schemaPath, 'allOf'), String(index)),
            },
            resolve,
            visited,
          ),
        );
  return parts;
}
