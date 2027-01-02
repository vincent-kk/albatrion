import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { Optional } from '@aileron/declare';

import { RESERVED_SCHEMA_KEYS } from '@/schema-form/constants/reservedSchemaKeys';
import { FormErrorCode } from '@/schema-form/errors';
import { appendSegment } from '@/schema-form/helpers/jsonPointer';
import {
  DISCRIMINATOR_UNREACHABLE_KIND,
} from '@/schema-form/core/engine/foundations/constants/declarationEvidence';
import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';
import {
  SCHEMA_KEYWORD_ANY_OF,
  SCHEMA_KEYWORD_ONE_OF,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import { SCHEMA_GROUP } from '../../../../../foundations/constants/schemaGroup';
import {
  TYPE_MASK,
  foldAllowedTypes,
} from '../../../../../foundations/utils/nodeIdentity/foldAllowedTypes';
import type { AnalysisContext } from '../../../types/analysis';
import type {
  BlueprintGate,
  BlueprintSchema,
} from '../../../../../structures/blueprint';
import { intersectAllowedTypes } from '../../../../../foundations/utils/nodeIdentity/intersectAllowedTypes';
import { isNullOnlyType } from '../../../../../foundations/utils/nodeIdentity/isNullOnlyType';
import { readAllowedTypes } from '../../../utils/allowedTypes/readAllowedTypes';
import { readSchemaObject } from '../../../utils/analyze/readSchemaObject';
import { throwBlueprintError } from '../../../utils/diagnostics/throwBlueprintError';
import { collectStaticSchemas } from '../references/collectStaticSchemas';
import { hasSharedTag } from './utils/hasSharedTag';
import { isTagOfTypes } from './utils/isTagOfTypes';
import { readHostTypes } from './readDiscriminatorBranches/readHostTypes';
import { readBranchTag } from './readDiscriminatorBranches/readBranchTag';

/** Union keywords whose branches are checked for a shared discriminator. */
const UNION_KEYWORDS: readonly ('oneOf' | 'anyOf')[] = [SCHEMA_KEYWORD_ONE_OF, SCHEMA_KEYWORD_ANY_OF];

/**
 * Read explicit discriminator tags from each branch's static conjunction.
 * @param context - Authored references and diagnostic collector
 * @param schema - Host carrying the explicit discriminator declaration
 * @param schemaPath - Authored host location
 * @returns Branch-location descriptors; branches lacking tags remain ungated
 */
export const readDiscriminatorBranches = (
  context: AnalysisContext,
  schema: BlueprintSchema,
  schemaPath: string,
): Map<
  string,
  Extract<BlueprintGate, { kind: 'discriminator' }>['condition']
> => {
  const host = readSchemaObject(schema);
  const propertyName = host.controls?.discriminator;
  const result = new Map<
    string,
    Extract<BlueprintGate, { kind: 'discriminator' }>['condition']
  >();
  if (propertyName === undefined) return result;
  if (!propertyName.length)
    return throwBlueprintError(
      FormErrorCode.InvalidControlShape,
      appendSegment(
        appendSegment(schemaPath, SCHEMA_GROUP.controls),
        CONTROL_KEY.discriminator,
      ),
      {
        group: SCHEMA_GROUP.controls,
        key: CONTROL_KEY.discriminator,
        expected: RESERVED_SCHEMA_KEYS.controls.discriminator.shallow,
      },
      context.options,
    );
  const { hostTypes, hostTagTypes } = readHostTypes(
    context,
    collectStaticSchemas(context, schema, schemaPath),
    propertyName,
  );
  // The tag is a name of the object, which can be one of several kinds of the host.
  if (
    hostTypes !== undefined &&
    (foldAllowedTypes(hostTypes) & TYPE_MASK.object) === 0
  )
    return result;
  if (!isArray(host.oneOf) && !isArray(host.anyOf)) return result;
  const isTagStated =
    (isPlainObject(host.properties) && hasOwnProperty(host.properties, propertyName)) || undefined;
  for (const keyword of UNION_KEYWORDS) {
    if (!isArray(host[keyword])) continue;
    let previousMask: Optional<number>;
    const previousValues: unknown[] = [];
    for (let index = 0; index < host[keyword].length; index++) {
      const branch = host[keyword][index];
      const branchPath = appendSegment(
        appendSegment(schemaPath, keyword),
        index,
      );
      const parts = collectStaticSchemas(context, branch, branchPath);
      let branchTypes: ReturnType<typeof readAllowedTypes>;
      for (const part of parts)
        branchTypes = intersectAllowedTypes(
          branchTypes,
          readAllowedTypes(part.schema, part.schemaPath, context.options),
        );
      // A branch that takes no object has no tag: chosen by one, it would end the object that holds the tag.
      if (
        branchTypes !== undefined &&
        (foldAllowedTypes(branchTypes) & TYPE_MASK.object) === 0
      )
        continue;
      const tag = readBranchTag(context, parts, propertyName);
      if (tag === undefined) continue;
      const { values, tagTypes } = tag;
      if (!values.length)
        return throwBlueprintError(
          FormErrorCode.DiscriminatorMismatch,
          branchPath,
          { propertyName, reason: 'empty' },
          context.options,
        );
      // Null goes with any kind: the child takes the kind of the other branches and null.
      const mask =
        tagTypes === undefined || isNullOnlyType(tagTypes)
          ? undefined
          : foldAllowedTypes(tagTypes);
      if (
        hostTagTypes === undefined &&
        mask !== undefined &&
        previousMask !== undefined &&
        mask !== previousMask
      )
        return throwBlueprintError(
          FormErrorCode.DiscriminatorMismatch,
          branchPath,
          { propertyName, reason: DISCRIMINATOR_UNREACHABLE_KIND },
          context.options,
        );
      if (hasSharedTag(previousValues, values)) {
        return throwBlueprintError(
          FormErrorCode.DiscriminatorMismatch,
          branchPath,
          { propertyName, reason: 'overlap' },
          context.options,
        );
      }
      previousMask = mask ?? previousMask;
      previousValues.push(...values);
      result.set(
        branchPath,
        Object.freeze({
          propertyName,
          values: Object.freeze([...values]),
          ...(isTagStated && { isTagStated }),
          ...(hostTagTypes !== undefined &&
            (intersectAllowedTypes(tagTypes, hostTagTypes)?.length === 0 ||
              !values.some((value) => isTagOfTypes(value, hostTagTypes))) && {
              isKindUnreachable: true,
            }),
        }),
      );
    }
  }
  if (!result.size)
    return throwBlueprintError(
      FormErrorCode.DiscriminatorMismatch,
      schemaPath,
      { propertyName, reason: 'missing' },
      context.options,
    );
  return result;
};
