import { hasOwnProperty } from '@winglet/common-utils/lib';

import {
  JSONPointer,
  joinPointerWithPrefixOf,
  parseStandardPointer,
  rebasePointer,
} from '@/schema-form/helpers/jsonPointer';

import { FormErrorCode } from '../../../../../../errors';
import type { ReferenceContext } from '../../../types/analysis';
import type { BlueprintSchema } from '../../../types/schema';
import { throwBlueprintError } from '../../../utils/diagnostics/throwBlueprintError';
import { isBlueprintSchema } from './isBlueprintSchema';
import { findUnregisteredIdentifier } from './resources/findUnregisteredIdentifier';
import { getResourceIndex } from './resources/getResourceIndex';
import { readResourceScope } from './resources/readResourceScope';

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
  if (reference === '')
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
  try {
    const scope = readResourceScope(index, schemaPath);
    let fragment = reference;
    if (reference[0] !== JSONPointer.Fragment) {
      const uri = new URL(reference, scope.uri);
      fragment = uri.hash || JSONPointer.Fragment;
      uri.hash = '';
      const resource = index.resources.get(uri.href);
      if (!resource)
        throw new Error('The resource is outside the authored document.');
      schema = resource.schema;
      resourcePath = resource.schemaPath;
    } else if (scope.schemaPath !== JSONPointer.Fragment) {
      schema = scope.schema;
      resourcePath = scope.schemaPath;
    }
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
      if (
        step + 1 < names.length &&
        schema !== null &&
        typeof schema === 'object' &&
        hasOwnProperty(schema, '$ref') &&
        typeof Reflect.get(schema, '$ref') === 'string'
      )
        hasIntermediateReference = true;
    }
    if (resourcePath !== undefined)
      pointer = rebasePointer(pointer, JSONPointer.Fragment, resourcePath);
  } catch (cause) {
    return throwBlueprintError(
      FormErrorCode.UnknownJsonSchema,
      schemaPath,
      {
        reference,
        cause,
        guidance: 'The reference must be a valid local schema pointer.',
      },
      context.options,
    );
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
  if (!isBlueprintSchema(schema))
    return throwBlueprintError(
      FormErrorCode.UnknownJsonSchema,
      schemaPath,
      resourcePath === undefined
        ? { reference, guidance: 'The reference must identify a schema.' }
        : {
            reference,
            cause: new Error('The reference must identify a schema.'),
            guidance: 'The reference must be a valid local schema pointer.',
          },
      context.options,
    );
  return hasIntermediateReference
    ? { schema, schemaPath: pointer, hasIntermediateReference: true }
    : { schema, schemaPath: pointer };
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
