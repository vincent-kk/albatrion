import { getValue } from '@winglet/json';

import { OutsideReferenceError } from '../OutsideReferenceError';
import { append } from '../append';
import { atOrBelow } from '../atOrBelow';
import { isRecord } from '../isRecord';
import type { Schema } from '../types';

/** Location of one referenceable resource within the authored document. */
interface Resource {
  /** Absolute identifier for this resource. */
  uri: string;
  /** Global JSON Pointer location. */
  schemaPath: string;
}

/** Reference target with its original document address. */
export interface ReferenceTarget {
  /** Authored referent, without merged or rewritten constraints. */
  schema: Schema;
  /** Global pointer to this resource or subschema. */
  schemaPath: string;
}

/**
 * Index local data without inlining schema fragments or evaluating controls.
 * @param root - Authored root and definitions supplied with the form.
 * @returns Resolver for references at an authored position in the document.
 */
export function localReferences(root: Schema) {
  const uri = root.$schema;
  const key =
    typeof uri === 'string' && uri.includes('draft-04') ? 'id' : '$id';
  const base = 'https://schema-form.invalid/';
  const fallback = { uri: base, schemaPath: '#' };
  const scopes: Resource[] = [];
  const resources = new Map<string, Resource>();
  const ancestors = new Set<Schema>();
  register(root, fallback);
  if (!scopes.length || scopes[0].schemaPath !== '#') {
    scopes.unshift(fallback);
    resources.set(base, fallback);
  }
  scopes.reverse();

  return (reference: string, holder: string): ReferenceTarget => {
    const current =
      scopes.find(({ schemaPath }) => atOrBelow(schemaPath, holder)) ??
      fallback;
    const destination = parse(reference, current.uri);
    const fragment = destination.hash;
    destination.hash = '';
    const resource = reference.startsWith('#')
      ? current
      : resources.get(destination.href);
    if (!resource) throw new OutsideReferenceError('$ref');
    const pointer = decodeURIComponent(fragment.slice(1));
    if (pointer && !pointer.startsWith('/'))
      throw new OutsideReferenceError('$ref');
    const schemaPath = resource.schemaPath + pointer;
    const value: unknown = getValue(root, schemaPath);
    if (value === true) return { schema: {}, schemaPath };
    if (!isRecord(value)) throw new OutsideReferenceError('$ref');
    return { schema: value, schemaPath };
  };

  /**
   * Record an identifier and descend through the supported schema positions.
   * @param schema - Authored schema at the indicated position.
   * @param owner - Location of this schema and inherited resource URI.
   */
  function register(schema: Schema, owner: Resource): void {
    if (ancestors.has(schema)) throw new OutsideReferenceError('$ref cycle');
    ancestors.add(schema);
    const identifier = schema[key];
    const resource =
      typeof identifier === 'string' &&
      identifier &&
      !identifier.startsWith('#')
        ? {
            uri: parse(identifier, owner.uri).href,
            schemaPath: owner.schemaPath,
          }
        : owner;
    if (resource !== owner) {
      if (resources.has(resource.uri)) throw new OutsideReferenceError(key);
      scopes.push(resource);
      resources.set(resource.uri, resource);
    }
    for (const [keyword, value] of Object.entries(schema)) {
      const path = append(owner.schemaPath, keyword);
      if (
        [
          'properties',
          'definitions',
          '$defs',
          'patternProperties',
          'dependentSchemas',
        ].includes(keyword) &&
        isRecord(value)
      ) {
        for (const [name, child] of Object.entries(value))
          if (isRecord(child))
            register(child, {
              uri: resource.uri,
              schemaPath: append(path, name),
            });
      }
      if (
        ['items', 'prefixItems', 'allOf', 'oneOf', 'anyOf'].includes(keyword) &&
        Array.isArray(value)
      ) {
        for (const [index, child] of value.entries())
          if (isRecord(child))
            register(child, {
              uri: resource.uri,
              schemaPath: append(path, String(index)),
            });
      }
      if (
        [
          'items',
          'additionalItems',
          'additionalProperties',
          'contains',
          'if',
          'then',
          'else',
          'not',
        ].includes(keyword) &&
        isRecord(value)
      )
        register(value, { uri: resource.uri, schemaPath: path });
    }
    ancestors.delete(schema);
  }
}

/**
 * Resolve a URI in the supplied lexical resource.
 * @param input - Authored identifier or reference.
 * @param base - Absolute URI of its resource.
 * @returns Parsed URI without any I/O.
 */
function parse(input: string, base: string): URL {
  try {
    return new URL(input, base);
  } catch {
    throw new OutsideReferenceError('$ref');
  }
}
