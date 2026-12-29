import { hasOwnProperty } from '@winglet/common-utils/lib';

import {
  JSONPointer as $,
  isReservedPercentName,
  joinPointerWithPrefixOf,
  parseStandardPointer,
  rebasePointer,
} from '@/schema-form/helpers/jsonPointer';
import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';
import {
  NON_SCHEMA_REFERENCE_MESSAGE,
  REFERENCE_FAILURE_TARGET_RESOURCE,
} from '@/schema-form/core/engine/processes/compile/buildNodes/constants/referenceDiagnostics';
import {
  SCHEMA_KEYWORD_ID,
  SCHEMA_KEYWORD_LEGACY_ID,
  SCHEMA_KEYWORD_REFERENCE,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import { FormErrorCode } from '../../../../../../../errors';
import { readSchemaIdentifierKeyword } from '../../../../../foundations/utils/schema/readSchemaIdentifierKeyword';
import type { ReferenceContext } from '../../../types/analysis';
import type { BlueprintSchema } from '../../../../../structures/blueprint';
import { createAuthoredReader } from '../../../utils/authored/createAuthoredReader';
import { throwBlueprintError } from '../../../utils/diagnostics/throwBlueprintError';
import { isBlueprintSchema } from './isBlueprintSchema';
import { findAmbiguousIdentifier } from './resources/findAmbiguousIdentifier';
import { findUnregisteredIdentifier } from './resources/findUnregisteredIdentifier';
import { getResourceIndex } from './resources/getResourceIndex';
import { readResourceScope } from './resources/readResourceScope';
import { throwAmbiguousIdentifier } from './resources/throwAmbiguousIdentifier';
import { throwReservedDefinition } from './throwReservedDefinition';

/** A literal reference target in the authored document. */
export interface ReferenceTarget {
  /** Target schema as authored. */
  readonly schema: BlueprintSchema;
  /** Canonical fragment pointer of the target in the authored document. */
  readonly schemaPath: string;
  /** Whether a step before the target reached an object holding its own reference. */
  readonly hasIntermediateReference?: true;
}

/**
 * Resolve a local authored reference without expanding its target.
 * @param context - Root-local analysis state.
 * @param reference - URI reference relative to the enclosing resource.
 * @param schemaPath - Referring location used for scope and errors.
 * @returns Literal target schema and its canonical authored JSON Pointer.
 * @throws A schema error when the reference leads nowhere, or through a name that its canonical pointer cannot hold.
 */
export const resolveReference = (
  context: ReferenceContext,
  reference: string,
  schemaPath: string,
): ReferenceTarget => {
  let pointer: string;
  let schema: unknown = context.schema;
  let resourcePath: string | undefined;
  let hasIntermediateReference = false;
  let reservedName: string | undefined;
  if (reference === EMPTY_STRING)
    return throwBlueprintError(
      FormErrorCode.UnknownJsonSchema,
      schemaPath,
      { reference, guidance: 'The reference cannot be empty.' },
      context.options,
    );
  const index = getResourceIndex(context);
  const holderIdentifier = findUnregisteredIdentifier(index, schemaPath);
  if (holderIdentifier !== undefined)
    return throwUnreadIdentifier(
      context,
      reference,
      schemaPath,
      holderIdentifier,
    );
  const scope = readResourceScope(index, schemaPath);
  const holderAmbiguity = findAmbiguousIdentifier(index, scope);
  if (holderAmbiguity)
    return throwAmbiguousIdentifier(context, holderAmbiguity);

  let fragment = reference;
  if (reference[0] !== $.Fragment) {
    let uri: URL;
    try {
      uri = new URL(reference, scope.uri);
    } catch (cause) {
      return throwInvalidReference(context, reference, schemaPath, cause);
    }
    fragment = uri.hash || $.Fragment;
    uri.hash = EMPTY_STRING;
    const resource = index.resources.get(uri.href);
    if (!resource)
      return throwInvalidReference(
        context,
        reference,
        schemaPath,
        new Error('The resource is outside the authored document.'),
        REFERENCE_FAILURE_TARGET_RESOURCE,
      );
    const uriAmbiguity = findAmbiguousIdentifier(index, resource);
    if (uriAmbiguity) return throwAmbiguousIdentifier(context, uriAmbiguity);
    schema = resource.schema;
    resourcePath = resource.schemaPath;
    reservedName = resource.reservedName;
  } else if (scope.schemaPath !== $.Fragment) {
    schema = scope.schema;
    resourcePath = scope.schemaPath;
  }

  try {
    const names = parseStandardPointer(fragment);
    pointer = joinPointerWithPrefixOf(fragment, names);
    for (let step = 0; step < names.length; step++) {
      const name = names[step];
      if (
        schema === null ||
        typeof schema !== 'object' ||
        !hasOwnProperty(schema, name)
      ) {
        schema = undefined;
        break;
      }
      schema = Reflect.get(schema, name);
      if (isReservedPercentName(name)) reservedName ??= name;
      if (
        step + 1 < names.length &&
        schema !== null &&
        typeof schema === 'object' &&
        hasOwnProperty(schema, SCHEMA_KEYWORD_REFERENCE) &&
        typeof Reflect.get(schema, SCHEMA_KEYWORD_REFERENCE) === 'string'
      )
        hasIntermediateReference = true;
    }
    if (resourcePath !== undefined)
      pointer = rebasePointer(pointer, $.Fragment, resourcePath);
  } catch (cause) {
    return throwInvalidReference(context, reference, schemaPath, cause);
  }
  if (reservedName !== undefined)
    return throwReservedDefinition(context, reference, schemaPath, reservedName);
  if (index.ambiguousIdentifiers) {
    const targetAmbiguity = findAmbiguousIdentifier(
      index,
      readResourceScope(index, pointer),
    );
    if (targetAmbiguity)
      return throwAmbiguousIdentifier(context, targetAmbiguity);
  }
  const targetIdentifier = findUnregisteredIdentifier(
    index,
    pointer,
    resourcePath,
  );
  if (targetIdentifier !== undefined)
    return throwUnreadIdentifier(
      context,
      reference,
      schemaPath,
      targetIdentifier,
    );
  if (!isBlueprintSchema(schema)) {
    if (resourcePath !== undefined)
      return throwInvalidReference(
        context,
        reference,
        schemaPath,
        new Error(NON_SCHEMA_REFERENCE_MESSAGE),
      );
    return throwBlueprintError(
      FormErrorCode.UnknownJsonSchema,
      schemaPath,
      { reference, guidance: NON_SCHEMA_REFERENCE_MESSAGE },
      context.options,
    );
  }
  // A pointer can end outside the schema keywords, where the read of the root does not arrive.
  const target = (context.readAuthored ??= createAuthoredReader())(schema);
  return hasIntermediateReference
    ? { schema: target, schemaPath: pointer, hasIntermediateReference: true }
    : { schema: target, schemaPath: pointer };
};

/**
 * Report why construction cannot bind a reference through an excluded identifier.
 * @param context - Analysis options controlling diagnostic handling.
 * @param reference - Authored reference string.
 * @param schemaPath - Canonical pointer of the reference holder.
 * @param unregisteredIdentifierPath - Position of the object holding the unread identifier.
 * @returns Never; validators can apply a different schema along this reference.
 */
const throwUnreadIdentifier = (
  context: ReferenceContext,
  reference: string,
  schemaPath: string,
  unregisteredIdentifierPath: string,
): never => {
  const guidance = `The reference crosses an unread resource identifier at ${unregisteredIdentifierPath}.`;
  return throwBlueprintError(
    FormErrorCode.UnknownJsonSchema,
    schemaPath,
    { reference, unregisteredIdentifierPath, guidance },
    context.options,
  );
};

/**
 * Report a malformed reference or a reference to a resource outside the document.
 * @param context - Analysis options controlling diagnostic handling.
 * @param reference - Authored reference that could not be resolved.
 * @param schemaPath - Canonical pointer of the reference holder.
 * @param cause - The failure encountered before binding a local schema.
 * @param target - Whether resource lookup failed before its local pointer could be read.
 * @returns Never; the reference cannot be applied.
 */
const throwInvalidReference = (
  context: ReferenceContext,
  reference: string,
  schemaPath: string,
  cause: unknown,
  target: 'pointer' | 'resource' = 'pointer',
): never => {
  let guidance = 'The reference must be a valid local schema pointer.';
  if (target === REFERENCE_FAILURE_TARGET_RESOURCE) {
    const dialect =
      typeof context.schema === 'object' ? context.schema.$schema : undefined;
    const key = readSchemaIdentifierKeyword(
      typeof dialect === 'string' ? dialect : undefined,
    );
    const unreadKey = key === SCHEMA_KEYWORD_LEGACY_ID ? SCHEMA_KEYWORD_ID : SCHEMA_KEYWORD_LEGACY_ID;
    guidance = `The reference must identify a resource in the authored document. The root schema's dialect selects '${key}' as the identifier key, so '${unreadKey}' does not identify a resource in this document.`;
  }
  return throwBlueprintError(
    FormErrorCode.UnknownJsonSchema,
    schemaPath,
    { reference, cause, guidance },
    context.options,
  );
};
