import { isArray } from '@winglet/common-utils/filter';

import type { Dictionary } from '@aileron/declare';
import type { Fn } from '@aileron/declare';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';
import {
  NODE_STRATEGY_TERMINAL,
} from '@/schema-form/constants/fieldNodeStrategies';
import {
  NODE_TYPE_UNION,
  NODE_TYPE_VIRTUAL,
} from '@/schema-form/constants/fieldNodeTypes';
import { FORM_ERROR_LEVEL_WARNING } from '@/schema-form/constants/formError';
import { SCHEMA_TYPE_OBJECT } from '@/schema-form/constants/jsonSchemaTypes';
import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';
import { SCHEMA_GROUP } from '@/schema-form/core/engine/foundations/constants/schemaGroup';
import {
  SCHEMA_KEYWORD_CONTAINS,
  SCHEMA_KEYWORD_DEPENDENCIES,
  SCHEMA_KEYWORD_DEPENDENT_REQUIRED,
  SCHEMA_KEYWORD_DEPENDENT_SCHEMAS,
  SCHEMA_KEYWORD_IF,
  SCHEMA_KEYWORD_NOT,
  SCHEMA_KEYWORD_UNEVALUATED_ITEMS,
  SCHEMA_KEYWORD_UNEVALUATED_PROPERTIES,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import { FormWarningCode } from '../../../../../../errors';
import { readValidatedControls } from '../../../../foundations/utils/controls/readValidatedControls';
import type { BlueprintDiagnostic } from '../../../../structures/blueprint';
import { readSchemaObject } from '../../utils/analyze/readSchemaObject';
import { collectDiscriminatorTagWarnings } from './collectDiscriminatorTagWarnings';
import { collectInactiveValueWarnings } from './collectInactiveValueWarnings';
import type { getWarningBranchFragmentIds } from './getWarningBranchFragmentIds';
import { isNullOnlyType } from '../../utils/allowedTypes/isNullOnlyType';
import type { BlueprintNode, PropertyDeclaration } from '../../../../structures/blueprint';

/** Dependency keywords the form ignores on any declaration. */
const IGNORED_DEPENDENCY_KEYWORDS = [SCHEMA_KEYWORD_DEPENDENT_SCHEMAS, SCHEMA_KEYWORD_DEPENDENCIES];

/** Keywords the form ignores inside an `allOf` branch. */
const ALL_OF_IGNORED_KEYWORDS = [
  SCHEMA_KEYWORD_NOT,
  SCHEMA_KEYWORD_DEPENDENCIES,
  SCHEMA_KEYWORD_DEPENDENT_REQUIRED,
  SCHEMA_KEYWORD_DEPENDENT_SCHEMAS,
  SCHEMA_KEYWORD_UNEVALUATED_PROPERTIES,
  SCHEMA_KEYWORD_UNEVALUATED_ITEMS,
  SCHEMA_KEYWORD_CONTAINS,
];

/**
 * Collect the warnings about what one declaration states and the form does not act on.
 * @param node - Node the declaration contributes to
 * @param declaration - Authored contribution
 * @param branches - Fragments that are `allOf` or union branches
 * @param emit - Root-local diagnostic consumer with duplicate suppression
 */
export const collectDeclarationWarnings = (
  node: BlueprintNode,
  declaration: PropertyDeclaration,
  branches: ReturnType<typeof getWarningBranchFragmentIds>,
  emit: Fn<[diagnostic: BlueprintDiagnostic]>,
): void => {
  const schema = readSchemaObject(declaration.schema);
  const propertyName = schema.controls?.discriminator;
  if (propertyName !== undefined && propertyName.length) {
    const reason =
      node.kind !== SCHEMA_TYPE_OBJECT && node.kind !== NODE_TYPE_VIRTUAL
        ? 'host'
        : !isArray(schema.oneOf) && !isArray(schema.anyOf)
          ? NODE_TYPE_UNION
          : undefined;
    if (reason)
      emit({
        code: FormWarningCode.DiscriminatorIgnoredForForm,
        level: FORM_ERROR_LEVEL_WARNING,
        schemaPath: appendSegment(
          appendSegment(declaration.schemaPath, SCHEMA_GROUP.controls),
          CONTROL_KEY.discriminator,
        ),
        details: { propertyName, reason },
      });
  }
  if (
    schema.if !== undefined &&
    node.kind !== SCHEMA_TYPE_OBJECT &&
    node.kind !== NODE_TYPE_VIRTUAL &&
    (!isArray(node.schemaType) || !node.schemaType.includes(SCHEMA_TYPE_OBJECT))
  )
    emit({
      code: FormWarningCode.IfOnNonObjectHost,
      level: FORM_ERROR_LEVEL_WARNING,
      schemaPath: appendSegment(declaration.schemaPath, SCHEMA_KEYWORD_IF),
      details: { kind: node.kind },
    });
  collectInactiveValueWarnings(
    readValidatedControls(declaration.schema),
    declaration.schemaPath,
    emit,
  );
  const warning = (
    code: FormWarningCode,
    details: Dictionary<unknown> = {},
  ): void =>
    emit({
      code,
      level: FORM_ERROR_LEVEL_WARNING,
      schemaPath: declaration.schemaPath,
      details,
    });
  for (const keyword of IGNORED_DEPENDENCY_KEYWORDS)
    if (schema[keyword] !== undefined)
      warning(FormWarningCode.DependentSchemasIgnoredForForm, {
        keyword,
      });
  if (branches.allOf.has(declaration.fragmentId))
    for (const keyword of ALL_OF_IGNORED_KEYWORDS)
      if (schema[keyword] !== undefined)
        warning(FormWarningCode.AllOfKeywordIgnoredForForm, {
          keyword,
        });
  if (
    node.kind === SCHEMA_TYPE_OBJECT &&
    node.strategyCapability.kind !== NODE_STRATEGY_TERMINAL &&
    (schema.readOnly !== undefined ||
      schema.controls?.readOnly !== undefined ||
      schema.controls?.disabled !== undefined)
  )
    warning(FormWarningCode.LockOnNonTerminalObject);
  if (branches.union.has(declaration.fragmentId)) {
    if (schema.if !== undefined && schema.else !== false)
      warning(FormWarningCode.IfWithoutElseFalse);
    if (
      isNullOnlyType(schema.type) &&
      (schema.properties !== undefined ||
        schema.controls?.active !== undefined)
    )
      warning(FormWarningCode.NullBranchIgnoredForForm);
  }
  if (node.strategyCapability.kind === NODE_STRATEGY_TERMINAL) return;
  collectDiscriminatorTagWarnings(node, declaration, emit);
};
