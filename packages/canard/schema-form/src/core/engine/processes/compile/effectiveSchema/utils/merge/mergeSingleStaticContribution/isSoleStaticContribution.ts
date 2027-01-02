import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';
import {
  EFFECTIVE_SCHEMA_MODE_STATIC,
} from '@/schema-form/core/engine/processes/compile/constants/effectiveSchemaMode';
import {
  SCHEMA_KEYWORD_MAX_ITEMS,
  SCHEMA_KEYWORD_MAX_PROPERTIES,
  SCHEMA_KEYWORD_MIN_ITEMS,
  SCHEMA_KEYWORD_MIN_PROPERTIES,
  SCHEMA_KEYWORD_NULLABLE,
} from '@/schema-form/core/engine/processes/compile/effectiveSchema/constants/schemaKeywords';
import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_ROLE_DECLARATION,
  DECLARATION_SCOPE_NODE,
} from '@/schema-form/core/engine/foundations/constants/declaration';
import {
  SCHEMA_KEYWORD_CONST,
  SCHEMA_KEYWORD_ENUM,
  SCHEMA_KEYWORD_EXCLUSIVE_MAXIMUM,
  SCHEMA_KEYWORD_EXCLUSIVE_MINIMUM,
  SCHEMA_KEYWORD_MAX_LENGTH,
  SCHEMA_KEYWORD_MAXIMUM,
  SCHEMA_KEYWORD_MIN_LENGTH,
  SCHEMA_KEYWORD_MINIMUM,
  SCHEMA_KEYWORD_MULTIPLE_OF,
  SCHEMA_KEYWORD_PATTERN,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import { SCHEMA_GROUP } from '../../../../../../foundations/constants/schemaGroup';
import type { BlueprintNode, PropertyDeclaration } from '../../../../../../structures/blueprint';
import type { EffectiveSchemaOptions } from '../../../types/options';

/**
 * Tell whether a node's one declaration already is its effective schema, so that nothing has to be intersected.
 * @param node - Validated scalar anchor and complete declaration set.
 * @param declarations - Static contributions selected in authored order.
 * @param options - Static mode and diagnostic policies; a custom policy must see the ordered fold.
 * @returns Whether it states one plain type and no keyword the fold would normalize.
 */
export const isSoleStaticContribution = (
  node: BlueprintNode,
  declarations: readonly PropertyDeclaration[],
  options: EffectiveSchemaOptions,
): boolean => {
  if (
    options.mode !== EFFECTIVE_SCHEMA_MODE_STATIC ||
    options.isAtomic !== undefined ||
    options.collect !== undefined ||
    node.isNullable ||
    node.kind === NODE_TYPE_VIRTUAL ||
    node.declarations.length !== 1 ||
    declarations.length !== 1
  )
    return false;
  const declaration = declarations[0];
  const source = declaration.schema;
  if (
    declaration !== node.declarations[0] ||
    declaration.gates.length !== 0 ||
    declaration.context !== DECLARATION_CONTEXT_CONJUNCTION ||
    declaration.role !== DECLARATION_ROLE_DECLARATION ||
    declaration.scope !== DECLARATION_SCOPE_NODE ||
    declaration.isValidationOnly ||
    typeof source === 'boolean' ||
    typeof source.type !== 'string' ||
    source.type !== node.schemaType ||
    SCHEMA_KEYWORD_NULLABLE in source ||
    SCHEMA_KEYWORD_PATTERN in source ||
    SCHEMA_GROUP.options in source ||
    SCHEMA_KEYWORD_ENUM in source ||
    SCHEMA_KEYWORD_CONST in source ||
    SCHEMA_KEYWORD_MULTIPLE_OF in source ||
    SCHEMA_KEYWORD_MINIMUM in source ||
    SCHEMA_KEYWORD_MAXIMUM in source ||
    SCHEMA_KEYWORD_EXCLUSIVE_MINIMUM in source ||
    SCHEMA_KEYWORD_EXCLUSIVE_MAXIMUM in source ||
    SCHEMA_KEYWORD_MIN_LENGTH in source ||
    SCHEMA_KEYWORD_MAX_LENGTH in source ||
    SCHEMA_KEYWORD_MIN_ITEMS in source ||
    SCHEMA_KEYWORD_MAX_ITEMS in source ||
    SCHEMA_KEYWORD_MIN_PROPERTIES in source ||
    SCHEMA_KEYWORD_MAX_PROPERTIES in source
  )
    return false;
  return true;
};
