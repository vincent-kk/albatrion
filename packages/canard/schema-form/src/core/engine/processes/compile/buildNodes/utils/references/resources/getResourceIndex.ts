import { isArray } from '@winglet/common-utils/filter';
import { stableEquals } from '@winglet/common-utils/object';

import {
  JSONPointer as $,
  appendSegment,
} from '@/schema-form/helpers/jsonPointer';
import {
  SCHEMA_KEYWORD_SCHEMA,
} from '@/schema-form/core/engine/processes/compile/constants/schemaKeywords';
import {
  KEYWORD_POSITION_CHILDREN,
  KEYWORD_POSITION_SCHEMA,
  UNREGISTERED_IDENTIFIER_UNREAD,
} from '@/schema-form/core/engine/processes/compile/buildNodes/constants/schemaResource';
import {
  SCHEMA_KEYWORD_CONST,
  SCHEMA_KEYWORD_DEFAULT,
  SCHEMA_KEYWORD_ENUM,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import {
  SCHEMA_LIST_KEYWORDS,
  SCHEMA_MAP_KEYWORDS,
  SCHEMA_SINGLE_KEYWORDS,
} from '../../../../../../foundations/constants/schemaKeywords';
import { readSchemaIdentifierKeyword } from '../../../../../../foundations/utils/schema/readSchemaIdentifierKeyword';
import type { ReferenceContext } from '../../../../types/analysis';
import type {
  AmbiguousResourceIdentifier,
  SchemaResource,
  SchemaResourceIndex,
} from '../../../../../../structures/blueprint';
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
  /** Nearest schema-position dialect, used to determine which identifier forms are valid. */
  dialect: string | undefined;
  /** Schema or subschema container reached from the root through schema keywords. */
  keywordPosition?: 'schema' | 'children';
  /** Whether this object holds author-defined names. */
  isMap?: boolean;
  /** Whether the object lies inside instance data. */
  isData?: boolean;
  /** Whether this frame ends the object's traversal for cycle detection. */
  isExit?: true;
}

/**
 * Index resource identities and record identifier locations that do not establish resources.
 * @param context - Analysis owning the immutable authored document.
 * @returns Cached resource identities, registration positions and ambiguous or unregistered identifiers.
 */
export const getResourceIndex = (
  context: ReferenceContext,
): SchemaResourceIndex => {
  if (context.resourceIndex) return context.resourceIndex;
  let root: SchemaResource = {
    schema: context.schema,
    schemaPath: $.Fragment,
    uri: 'https://schema-form.invalid/',
  };
  const declaredRootDialect =
    typeof context.schema === 'object' ? context.schema.$schema : undefined;
  const rootDialect =
    typeof declaredRootDialect === 'string' ? declaredRootDialect : undefined;
  const identifierKey = readSchemaIdentifierKeyword(rootDialect);
  const resources = new Map<string, SchemaResource>();
  let ambiguousIdentifiers:
    | Map<string, AmbiguousResourceIdentifier>
    | undefined;
  const registrations = new Map<string, SchemaResource>();
  const unregisteredIdentifiers = new Map<string, 'unread' | 'non-resource'>();
  const ancestors = new WeakSet<object>();
  const pending: DocumentEntry[] =
    typeof context.schema === 'object'
      ? [
          {
            value: context.schema,
            schemaPath: root.schemaPath,
            resource: root,
            dialect: rootDialect,
            keywordPosition: KEYWORD_POSITION_SCHEMA,
          },
        ]
      : [];
  for (let entry = pending.pop(); entry; entry = pending.pop()) {
    const { value, schemaPath, isMap, isData, isExit } = entry;
    if (isExit) {
      ancestors.delete(value);
      continue;
    }
    if (ancestors.has(value)) continue;
    const isSchema = !isData && !isMap && !isArray(value);
    let { dialect, resource } = entry;
    if (
      isSchema &&
      entry.keywordPosition === KEYWORD_POSITION_SCHEMA &&
      schemaPath !== $.Fragment
    ) {
      const declared: unknown = Reflect.get(value, SCHEMA_KEYWORD_SCHEMA);
      if (typeof declared === 'string') dialect = declared;
    }
    const identifier: unknown = Reflect.get(value, identifierKey);
    if (typeof identifier === 'string') {
      const isModern =
        dialect?.includes('2019-09') || dialect?.includes('2020-12');
      if (
        isSchema &&
        identifier !== $.Root &&
        identifier !== $.Fragment &&
        (isModern || identifier[0] !== $.Fragment) &&
        isBlueprintSchema(value)
      ) {
        const candidate = {
          schema: value,
          schemaPath,
          uri: resolveResourceIdentifier(
            identifier,
            resource.uri,
            schemaPath,
            context,
          ),
        };
        const previous = resources.get(candidate.uri);
        if (previous?.schemaPath === $.Fragment) {
          unregisteredIdentifiers.set(schemaPath, UNREGISTERED_IDENTIFIER_UNREAD);
        } else {
          resource = candidate;
          if (previous && !stableEquals(previous.schema, value)) {
            ambiguousIdentifiers ??= new Map();
            if (!ambiguousIdentifiers.has(resource.uri))
              ambiguousIdentifiers.set(resource.uri, {
                identifier: resource.uri,
                schemaPath,
                previousSchemaPath: previous.schemaPath,
              });
          } else resources.set(resource.uri, resource);
          if (schemaPath === $.Fragment) root = resource;
          registrations.set(schemaPath, resource);
        }
      } else if (schemaPath !== $.Fragment) {
        unregisteredIdentifiers.set(
          schemaPath,
          isSchema ? 'non-resource' : UNREGISTERED_IDENTIFIER_UNREAD,
        );
      }
    }
    ancestors.add(value);
    pending.push({ ...entry, isExit: true });
    for (const [key, child] of Object.entries(value))
      if (child !== null && typeof child === 'object') {
        const isMap = isSchema && SCHEMA_MAP_KEYWORDS.includes(key);
        let keywordPosition: DocumentEntry['keywordPosition'];
        if (entry.keywordPosition === KEYWORD_POSITION_CHILDREN)
          keywordPosition = KEYWORD_POSITION_SCHEMA;
        else if (entry.keywordPosition === KEYWORD_POSITION_SCHEMA) {
          if (SCHEMA_SINGLE_KEYWORDS.includes(key))
            keywordPosition = isArray(child)
              ? KEYWORD_POSITION_CHILDREN
              : KEYWORD_POSITION_SCHEMA;
          else if (isArray(child) ? SCHEMA_LIST_KEYWORDS.includes(key) : isMap)
            keywordPosition = KEYWORD_POSITION_CHILDREN;
        }
        pending.push({
          value: child,
          schemaPath: appendSegment(schemaPath, key),
          resource,
          dialect,
          isMap,
          isData: isData || (isSchema && isDataKeyword(key)),
          keywordPosition,
        });
      }
  }
  if (!resources.has(root.uri)) resources.set(root.uri, root);
  return (context.resourceIndex = {
    root,
    resources,
    ambiguousIdentifiers,
    registrations,
    unregisteredIdentifiers,
  });
};

/**
 * Identify a keyword whose value contains instance data.
 * @param key - Key on a document object at a potential schema position.
 * @returns Whether its subtree can contain identifiers but cannot register them.
 */
const isDataKeyword = (key: string) =>
  key === SCHEMA_KEYWORD_ENUM ||
  key === SCHEMA_KEYWORD_CONST ||
  key === SCHEMA_KEYWORD_DEFAULT ||
  key === 'examples';
