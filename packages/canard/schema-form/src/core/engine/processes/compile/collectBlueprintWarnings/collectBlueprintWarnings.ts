import { isArray } from '@winglet/common-utils/filter';

import type { Dictionary } from '@aileron/declare';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';
import {
  NODE_STRATEGY_TERMINAL,
} from '@/schema-form/constants/fieldNodeStrategies';
import {
  NODE_TYPE_UNION,
  NODE_TYPE_VIRTUAL,
} from '@/schema-form/constants/fieldNodeTypes';
import { FORM_ERROR_LEVEL_WARNING } from '@/schema-form/constants/formError';
import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_INTEGER,
  SCHEMA_TYPE_NULL,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';
import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';
import {
  DISCRIMINATOR_UNREACHABLE_KIND,
} from '@/schema-form/core/engine/foundations/constants/declarationEvidence';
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

import { FormWarningCode } from '../../../../../errors';
import { readValidatedControls } from '../../../foundations/utils/controls/readValidatedControls';
import type {
  Blueprint,
  BlueprintDiagnostic,
  BlueprintOptions,
} from '../../../structures/blueprint';
import { readSchemaObject } from '../utils/analyze/readSchemaObject';
import { collectInactiveValueWarnings } from './utils/collectInactiveValueWarnings';
import { collectInlineTerminalWarnings } from './utils/collectInlineTerminalWarnings';
import { getWarningBranchFragmentIds } from './utils/getWarningBranchFragmentIds';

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
 * Collect advisory records only when a consumer explicitly requests diagnostics.
 * @param blueprint - Completed immutable graph retaining original declarations
 * @param collect - Requested collector; absent consumers cause no warning traversal
 * @returns Nothing; each code/location/discriminating-key occurrence is delivered once
 */
export const collectBlueprintWarnings = (
  blueprint: Blueprint,
  collect: BlueprintOptions['collect'],
): void => {
  if (!collect) return;
  const branches = getWarningBranchFragmentIds(blueprint);
  const seen = new Set<string>();
  const emit = (diagnostic: BlueprintDiagnostic): void => {
    const key = `${diagnostic.code}:${diagnostic.schemaPath}:${diagnostic.details.keyword ?? EMPTY_STRING}`;
    if (seen.has(key)) return;
    seen.add(key);
    collect(
      process.env.NODE_ENV !== 'production'
        ? Object.freeze(diagnostic)
        : diagnostic,
    );
  };
  for (const node of blueprint.nodes) {
    if (
      node.strategyCapability.kind === NODE_STRATEGY_TERMINAL &&
      !(
        node.childEntries.length ||
        node.prefixItems ||
        node.item ||
        node.materializeChildren
      )
    )
      collectInlineTerminalWarnings(node, emit);
    for (const declaration of node.declarations) {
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
          (schema.type === SCHEMA_TYPE_NULL ||
            (isArray(schema.type) &&
              schema.type.length === 1 &&
              schema.type[0] === SCHEMA_TYPE_NULL)) &&
          (schema.properties !== undefined ||
            schema.controls?.active !== undefined)
        )
          warning(FormWarningCode.NullBranchIgnoredForForm);
      }
      if (node.strategyCapability.kind === NODE_STRATEGY_TERMINAL) continue;
      for (const gate of declaration.gates) {
        if (gate.kind !== CONTROL_KEY.discriminator) continue;
        const descriptor = gate.condition;
        if (descriptor.isKindUnreachable || descriptor.values.length === 0) {
          emit({
            code: FormWarningCode.DiscriminatorBranchUnreachable,
            level: FORM_ERROR_LEVEL_WARNING,
            schemaPath: gate.schemaPath,
            details: {
              propertyName: descriptor.propertyName,
              reason: descriptor.isKindUnreachable
                ? DISCRIMINATOR_UNREACHABLE_KIND
                : 'empty',
            },
          });
          continue;
        }
        const tag = node.childEntries.find(
          (entry) => entry.name === descriptor.propertyName,
        )?.node;
        if (!tag) continue;
        const allowed: readonly unknown[] = isArray(tag.schemaType)
          ? tag.schemaType
          : [tag.schemaType];
        let hasInvalidDiscriminatorTag = false;

        const discriminatorValues = descriptor.values;
        for (
          let index = 0, count = discriminatorValues.length;
          index < count;
          index++
        ) {
          const value = discriminatorValues[index];

          if (
            value === null
              ? !tag.isNullable
              : !allowed.includes(
                  isArray(value)
                    ? SCHEMA_TYPE_ARRAY
                    : typeof value === 'number' &&
                        Number.isInteger(value) &&
                        allowed.includes(SCHEMA_TYPE_INTEGER)
                      ? SCHEMA_TYPE_INTEGER
                      : typeof value,
                )
          ) {
            hasInvalidDiscriminatorTag = true;
            break;
          }
        }

        if (hasInvalidDiscriminatorTag) {
          emit({
            code: FormWarningCode.DiscriminatorBranchUnreachable,
            level: FORM_ERROR_LEVEL_WARNING,
            schemaPath: gate.schemaPath,
            details: { propertyName: descriptor.propertyName, reason: DISCRIMINATOR_UNREACHABLE_KIND },
          });
        }
      }
    }
  }
};
