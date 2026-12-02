import { isArray } from '@winglet/common-utils/filter';

import type { Dictionary } from '@aileron/declare';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import { FormWarningCode } from '../../../../errors';
import { readValidatedControls } from '../../utils/controls/readValidatedControls';
import type {
  Blueprint,
  BlueprintDiagnostic,
  BlueprintOptions,
} from '../types/blueprint';
import { readSchemaObject } from '../utils/analyze/readSchemaObject';
import { collectInactiveValueWarnings } from './utils/collectInactiveValueWarnings';
import { collectInlineTerminalWarnings } from './utils/collectInlineTerminalWarnings';
import { getWarningBranchFragmentIds } from './utils/getWarningBranchFragmentIds';

/** Dependency keywords the form ignores on any declaration. */
const IGNORED_DEPENDENCY_KEYWORDS = ['dependentSchemas', 'dependencies'];

/** Keywords the form ignores inside an `allOf` branch. */
const ALL_OF_IGNORED_KEYWORDS = [
  'not',
  'dependencies',
  'dependentRequired',
  'dependentSchemas',
  'unevaluatedProperties',
  'unevaluatedItems',
  'contains',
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
    const key = `${diagnostic.code}:${diagnostic.schemaPath}:${diagnostic.details.keyword ?? ''}`;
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
      node.strategy === 'terminal' &&
      !(
        blueprint.useSelectedStrategy &&
        (node.childEntries.length ||
          node.prefixItems ||
          node.item ||
          node.materializeChildren)
      )
    )
      collectInlineTerminalWarnings(node, emit, blueprint.useSelectedStrategy);
    for (const declaration of node.declarations) {
      const schema = readSchemaObject(declaration.schema);
      const propertyName = schema.controls?.discriminator;
      if (propertyName !== undefined && propertyName.length) {
        const reason =
          node.kind !== 'object' && node.kind !== 'virtual'
            ? 'host'
            : !isArray(schema.oneOf) && !isArray(schema.anyOf)
              ? 'union'
              : undefined;
        if (reason)
          emit({
            code: FormWarningCode.DiscriminatorIgnoredForForm,
            level: 'warning',
            schemaPath: appendSegment(
              appendSegment(declaration.schemaPath, 'controls'),
              'discriminator',
            ),
            details: { propertyName, reason },
          });
      }
      if (
        schema.if !== undefined &&
        node.kind !== 'object' &&
        node.kind !== 'virtual' &&
        (!isArray(node.schemaType) || !node.schemaType.includes('object'))
      )
        emit({
          code: FormWarningCode.IfOnNonObjectHost,
          level: 'warning',
          schemaPath: appendSegment(declaration.schemaPath, 'if'),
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
          level: 'warning',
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
        node.kind === 'object' &&
        node.strategy === 'branch' &&
        (schema.readOnly !== undefined ||
          schema.controls?.readOnly !== undefined ||
          schema.controls?.disabled !== undefined)
      )
        warning(FormWarningCode.LockOnNonTerminalObject);
      if (branches.union.has(declaration.fragmentId)) {
        if (schema.if !== undefined && schema.else !== false)
          warning(FormWarningCode.IfWithoutElseFalse);
        if (
          (schema.type === 'null' ||
            (isArray(schema.type) &&
              schema.type.length === 1 &&
              schema.type[0] === 'null')) &&
          (schema.properties !== undefined ||
            schema.controls?.active !== undefined)
        )
          warning(FormWarningCode.NullBranchIgnoredForForm);
      }
      if (node.strategy === 'terminal') continue;
      for (const gate of declaration.gates) {
        if (gate.kind !== 'discriminator') continue;
        const descriptor = gate.condition;
        if (descriptor.isKindUnreachable || descriptor.values.length === 0) {
          emit({
            code: FormWarningCode.DiscriminatorBranchUnreachable,
            level: 'warning',
            schemaPath: gate.schemaPath,
            details: {
              propertyName: descriptor.propertyName,
              reason: descriptor.isKindUnreachable ? 'kind' : 'empty',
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
                    ? 'array'
                    : typeof value === 'number' &&
                        Number.isInteger(value) &&
                        allowed.includes('integer')
                      ? 'integer'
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
            level: 'warning',
            schemaPath: gate.schemaPath,
            details: { propertyName: descriptor.propertyName, reason: 'kind' },
          });
        }
      }
    }
  }
};
