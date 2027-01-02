import {
  KEYWORD_POSITION_CHILDREN,
  KEYWORD_POSITION_SCHEMA,
} from '@/schema-form/core/engine/processes/compile/buildNodes/constants/schemaResource';

import {
  SCHEMA_LIST_KEYWORDS,
  SCHEMA_SINGLE_KEYWORDS,
} from '../../../../../../../foundations/constants/schemaKeywords';

/**
 * Tell whether a document value sits where a schema is read, following the keywords from the root.
 * @param parent - Position of the object that holds the value; undefined outside every schema position
 * @param key - Key of the value
 * @param isList - Whether the value is an array
 * @param isMap - Whether the key is a map keyword of a schema object
 * @returns A schema, a container of schemas, or undefined for any other value
 */
export const readKeywordPosition = (
  parent: 'schema' | 'children' | undefined,
  key: string,
  isList: boolean,
  isMap: boolean,
): 'schema' | 'children' | undefined => {
  if (parent === KEYWORD_POSITION_CHILDREN) return KEYWORD_POSITION_SCHEMA;
  if (parent !== KEYWORD_POSITION_SCHEMA) return undefined;
  if (SCHEMA_SINGLE_KEYWORDS.includes(key))
    return isList ? KEYWORD_POSITION_CHILDREN : KEYWORD_POSITION_SCHEMA;
  return (isList ? SCHEMA_LIST_KEYWORDS.includes(key) : isMap)
    ? KEYWORD_POSITION_CHILDREN
    : undefined;
};
