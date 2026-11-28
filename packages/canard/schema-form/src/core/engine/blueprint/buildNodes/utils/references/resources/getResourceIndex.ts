import { isArray } from '@winglet/common-utils/filter';

import { JSONPointer, appendSegment } from '@/schema-form/helpers/jsonPointer';

import { FormErrorCode } from '../../../../../../../errors';
import {
  SCHEMA_LIST_KEYWORDS,
  SCHEMA_MAP_KEYWORDS,
  SCHEMA_SINGLE_KEYWORDS,
} from '../../../../../constants/schemaKeywords';
import { readSchemaIdentifierKeyword } from '../../../../../utils/schema/readSchemaIdentifierKeyword';
import type { ReferenceContext } from '../../../../types/analysis';
import type {
  SchemaResource,
  SchemaResourceIndex,
} from '../../../../types/references';
import { throwBlueprintError } from '../../../../utils/diagnostics/throwBlueprintError';
import { isBlueprintSchema } from '../isBlueprintSchema';
import { resolveResourceIdentifier } from './resolveResourceIdentifier';

/** A document object and the lexical state inherited from its enclosing object. */
interface DocumentEntry {
  /** Authored object or array. */
  value: object;
  /** Canonical authored pointer. */
  schemaPath: string;
  /** Nearest resource on the way to this object. */
  resource: SchemaResource;
  /** Nearest dialect declaration on the way to this object. */
  dialect: string | undefined;
  /** Schema or subschema container reached from the root through schema keywords. */
  keywordPosition?: 'schema' | 'children';
  /** Whether this object holds author-defined names. */
  isMap?: boolean;
  /** Whether this frame ends the object's traversal for cycle detection. */
  isExit?: true;
}

/**
 * Index authored resources across document objects, ignoring data keywords and schema map envelopes.
 * @param context - Analysis owning the immutable authored document.
 * @returns Cached resource identities, registration positions and dialect declarations.
 */
export const getResourceIndex = (
  context: ReferenceContext,
): SchemaResourceIndex => {
  if (context.resourceIndex) return context.resourceIndex;
  let root: SchemaResource = {
    schema: context.schema,
    schemaPath: JSONPointer.Fragment,
    uri: 'https://schema-form.invalid/',
  };
  const resources = new Map<string, SchemaResource>();
  const registrations = new Map<string, SchemaResource>();
  const dialects = new Map<string, string>();
  const ancestors = new WeakSet<object>();
  const pending: DocumentEntry[] =
    typeof context.schema === 'object'
      ? [
          {
            value: context.schema,
            schemaPath: root.schemaPath,
            resource: root,
            dialect: undefined,
            keywordPosition: 'schema',
          },
        ]
      : [];
  for (let entry = pending.pop(); entry; entry = pending.pop()) {
    const { value, schemaPath, isMap, isExit } = entry;
    if (isExit) {
      ancestors.delete(value);
      continue;
    }
    if (ancestors.has(value)) continue;
    const isSchema = !isMap && !isArray(value);
    let { dialect, resource } = entry;
    if (isSchema) {
      if (entry.keywordPosition === 'schema') {
        const declared: unknown = Reflect.get(value, '$schema');
        if (typeof declared === 'string') {
          dialect = declared;
          dialects.set(schemaPath, declared);
        }
      }
      const identifier: unknown = Reflect.get(
        value,
        readSchemaIdentifierKeyword(dialect),
      );
      const isModern =
        dialect?.includes('2019-09') || dialect?.includes('2020-12');
      if (
        typeof identifier === 'string' &&
        identifier !== '' &&
        identifier !== '#' &&
        (isModern || identifier[0] !== '#') &&
        isBlueprintSchema(value)
      ) {
        resource = {
          schema: value,
          schemaPath,
          uri: resolveResourceIdentifier(
            identifier,
            resource.uri,
            schemaPath,
            context,
          ),
        };
        const previous = resources.get(resource.uri);
        if (previous && previous.schema !== value)
          throwBlueprintError(
            FormErrorCode.UnknownJsonSchema,
            schemaPath,
            {
              identifier: resource.uri,
              previousSchemaPath: previous.schemaPath,
              guidance: `The resource identifier "${resource.uri}" is also registered at ${previous.schemaPath}.`,
            },
            context.options,
          );
        if (schemaPath === JSONPointer.Fragment) root = resource;
        resources.set(resource.uri, resource);
        registrations.set(schemaPath, resource);
      }
    }
    ancestors.add(value);
    pending.push({ ...entry, isExit: true });
    for (const [key, child] of Object.entries(value))
      if (
        child !== null &&
        typeof child === 'object' &&
        (!isSchema || !isDataKeyword(key))
      ) {
        const isMap = isSchema && SCHEMA_MAP_KEYWORDS.includes(key);
        let keywordPosition: DocumentEntry['keywordPosition'];
        if (entry.keywordPosition === 'children') keywordPosition = 'schema';
        else if (entry.keywordPosition === 'schema') {
          if (SCHEMA_SINGLE_KEYWORDS.includes(key))
            keywordPosition = isArray(child) ? 'children' : 'schema';
          else if (isArray(child) ? SCHEMA_LIST_KEYWORDS.includes(key) : isMap)
            keywordPosition = 'children';
        }
        pending.push({
          value: child,
          schemaPath: appendSegment(schemaPath, key),
          resource,
          dialect,
          isMap,
          keywordPosition,
        });
      }
  }
  if (!resources.has(root.uri)) resources.set(root.uri, root);
  return (context.resourceIndex = { root, resources, registrations, dialects });
};

/**
 * Identify a keyword whose value contains instance data.
 * @param key - Key on a document object at a potential schema position.
 * @returns Whether its subtree is excluded from resource and dialect discovery.
 */
const isDataKeyword = (key: string) =>
  key === 'enum' || key === 'const' || key === 'default' || key === 'examples';
