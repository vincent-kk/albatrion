import { SCHEMA_KEYWORD_SCHEMA } from '@/schema-form/core/engine/processes/compile/constants/schemaKeywords';
import {
  SCHEMA_KEYWORD_ADDITIONAL_ITEMS,
  SCHEMA_KEYWORD_ANY_OF,
  SCHEMA_KEYWORD_ELSE,
  SCHEMA_KEYWORD_ID,
  SCHEMA_KEYWORD_IF,
  SCHEMA_KEYWORD_ITEMS,
  SCHEMA_KEYWORD_LEGACY_ID,
  SCHEMA_KEYWORD_ONE_OF,
  SCHEMA_KEYWORD_PREFIX_ITEMS,
  SCHEMA_KEYWORD_REFERENCE,
  SCHEMA_KEYWORD_THEN,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import type { PropertyDeclaration } from '../../../../../structures/blueprint';
import type { EffectiveSchemaFields } from '../../types/state';
import { applyChangedKeys } from './utils/applyChangedKeys';

/** The keywords of which a schema shows one, the last as it is written. */
const REPLACED_KEYWORDS = new Set<string>([
  SCHEMA_KEYWORD_REFERENCE,
  SCHEMA_KEYWORD_SCHEMA,
  SCHEMA_KEYWORD_ID,
  SCHEMA_KEYWORD_LEGACY_ID,
  SCHEMA_KEYWORD_ITEMS,
  SCHEMA_KEYWORD_PREFIX_ITEMS,
  SCHEMA_KEYWORD_ADDITIONAL_ITEMS,
  SCHEMA_KEYWORD_ANY_OF,
  SCHEMA_KEYWORD_ONE_OF,
  SCHEMA_KEYWORD_IF,
  SCHEMA_KEYWORD_THEN,
  SCHEMA_KEYWORD_ELSE,
  '$defs',
  'definitions',
]);

/**
 * Give the keywords that one declaration takes from another the value of the last one that is written, where several ways bring a
 * declaration and it stands at another place there than by its first way.
 * @param current - The merged schema; changed.
 * @param authored - The declarations, each at its first way.
 * @param written - The same ones, each at its last way.
 */
export function applyLastWritten(
  current: EffectiveSchemaFields,
  authored: readonly PropertyDeclaration[],
  written: readonly PropertyDeclaration[],
): void {
  const listReplaced = (declarations: readonly PropertyDeclaration[]) =>
    declarations.flatMap(({ schema }) =>
      typeof schema === 'object'
        ? [
            Object.fromEntries(
              Object.entries(schema).filter(([key]) => REPLACED_KEYWORDS.has(key)),
            ),
          ]
        : [],
    );
  applyChangedKeys(current, listReplaced(authored), listReplaced(written), new Set());
}
