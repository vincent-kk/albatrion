
import type { Fn } from '@aileron/declare';

import {
  UNDETERMINED_SLOT_TYPE_GUIDANCE,
} from '@/schema-form/core/engine/processes/compile/buildNodes/constants/typeInferenceGuidance';

import { FormErrorCode } from '../../../../../../../../errors';
import type { AnalysisContext } from '../../../../types/analysis';
import type {
  PropertyDeclaration,
  SchemaTypeName,
} from '../../../../../../structures/blueprint';
import { throwBlueprintError } from '../../../../utils/diagnostics/throwBlueprintError';
import { type ChosenLocations, inferAllowedTypes } from '../inferAllowedTypes';
import type { UnusableLiteral } from '../inferLiteralTypes';
import { canHaveContainer } from './canHaveContainer';

/** Kinds read from declarations of one slot, with the failure owed when they settle nothing. */
export interface KindReader {
  /** Kinds one declaration states or implies; each is inferred once. */
  readonly readKinds: Fn<
    [declaration: PropertyDeclaration],
    readonly SchemaTypeName[] | undefined
  >;
  /**
   * Tell whether the kinds of a declaration come from pieces with a condition in its open branches alone. They narrow nothing while none
   * of these applies, so what another declaration states without a condition decides before them, and so does its structure.
   */
  readonly isChosen: Fn<[declaration: PropertyDeclaration], boolean>;
  /** Throw that the slot's type cannot be determined, naming the first literal pool that supplied no kind. */
  readonly rejectUndetermined: Fn<[], never>;
}

/**
 * Create the reader shared by the static and the dynamic resolution of one slot.
 * @param context - Root-local references and diagnostic collector
 * @param declarations - The slot's contributions; the first locates a failure without a literal pool
 * @returns The reader
 */
export const createKindReader = (
  context: AnalysisContext,
  declarations: readonly PropertyDeclaration[],
): KindReader => {
  /** Reuse each declaration's kind evidence across the static and dynamic paths. */
  let inferred:
    | Map<PropertyDeclaration, readonly SchemaTypeName[] | undefined>
    | undefined;
  const chosen: ChosenLocations = {};
  let unusableLiteral: UnusableLiteral | undefined;
  let hasContainer: boolean | undefined;
  const recordUnusable = (failure: UnusableLiteral) => {
    unusableLiteral ??= failure;
  };
  const readKinds = (declaration: PropertyDeclaration) => {
    inferred ??= new Map();
    if (!inferred.has(declaration))
      inferred.set(
        declaration,
        inferAllowedTypes(
          context,
          declaration.schema,
          declaration.schemaPath,
          recordUnusable,
          undefined,
          undefined,
          {
            cuts: 0,
            chosen,
            hasContainer: (hasContainer ??= canHaveContainer(declarations)),
          },
        ),
      );
    return inferred.get(declaration);
  };
  const isChosen = (declaration: PropertyDeclaration) =>
    readKinds(declaration) !== undefined && chosen.paths?.has(declaration.schemaPath) === true;
  const rejectUndetermined = () =>
    throwBlueprintError(
      FormErrorCode.UnknownJsonSchema,
      unusableLiteral?.schemaPath ?? declarations[0].schemaPath,
      {
        guidance:
          unusableLiteral?.guidance ??
          UNDETERMINED_SLOT_TYPE_GUIDANCE,
      },
      context.options,
    );
  return { readKinds, isChosen, rejectUndetermined };
};
