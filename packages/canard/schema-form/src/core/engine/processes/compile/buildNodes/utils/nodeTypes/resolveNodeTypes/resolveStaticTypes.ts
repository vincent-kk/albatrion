import { map as mapArray } from '@winglet/common-utils/array';

import type { Optional } from '@aileron/declare';

import {
  DECLARATION_CONTEXT_DECLARATION,
  DECLARATION_ROLE_DECLARATION,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import { SCHEMA_TYPE_NULL } from '@/schema-form/constants/jsonSchemaTypes';

import { FormErrorCode } from '../../../../../../../../errors';
import { foldAllowedTypes } from '../../../../../../foundations/utils/nodeIdentity/foldAllowedTypes';
import { unionAllowedTypes } from '../../../../../../foundations/utils/nodeIdentity/unionAllowedTypes';
import type { AnalysisContext } from '../../../../types/analysis';
import type {
  PropertyDeclaration,
  SchemaTypeName,
} from '../../../../../../structures/blueprint';
import { intersectAllowedTypes } from '../../../../../../foundations/utils/nodeIdentity/intersectAllowedTypes';
import { isNullOnlyType } from '../../../../utils/allowedTypes/isNullOnlyType';
import { readAllowedTypes } from '../../../../utils/allowedTypes/readAllowedTypes';
import { throwBlueprintError } from '../../../../utils/diagnostics/throwBlueprintError';
import type { KindReader } from './createKindReader';
import { inferHiddenStructure } from './inferHiddenStructure';
import { listKindSources } from './listKindSources';
import { orderUnconditional } from './orderUnconditional';
import { readFirstKinds } from './readFirstKinds';

/**
 * Resolve the kinds of a slot that always exists, and check the ungated declarations of union branches against them.
 * @param context - Root-local references and diagnostic collector
 * @param fixed - Contributions that always apply, at least one of them a declaration
 * @param declarations - Every contribution to the slot
 * @param evidence - Kind reader of the slot
 * @returns The admitted kinds in order
 * @throws When the types exclude each other, cannot be determined, or exclude a branch's own kinds
 */
export const resolveStaticTypes = (
  context: AnalysisContext,
  fixed: readonly PropertyDeclaration[],
  declarations: readonly PropertyDeclaration[],
  evidence: KindReader,
): readonly SchemaTypeName[] => {
  const { readKinds, rejectUndetermined } = evidence;
  let allowed: Optional<readonly SchemaTypeName[]>;
  /** Find the declaration that leaves no type; sets the types of those before it. */
  const findExcluding = (
    list: readonly PropertyDeclaration[],
  ): Optional<PropertyDeclaration> => {
    allowed = undefined;
    return list.find(({ schema, schemaPath }) => {
      const types = readAllowedTypes(schema, schemaPath, context.options);
      allowed = intersectAllowedTypes(allowed, types);
      return allowed?.length === 0;
    });
  };
  if (findExcluding(fixed)) {
    const written = orderUnconditional(context.fragments, fixed);
    return throwBlueprintError(
      FormErrorCode.AllOfTypeRedefinition,
      findExcluding(written)!.schemaPath,
      { declarations: mapArray(written, (item) => item.schemaPath) },
      context.options,
    );
  }
  if (!allowed) {
    // A definition can come under a condition first and without one behind the others.
    const [first] =
      fixed.length > 1 ? orderUnconditional(context.fragments, fixed) : fixed;
    allowed =
      readFirstKinds(context, first, declarations, evidence) ??
      unionAllowedTypes(
        listKindSources(context, declarations, readKinds).flatMap(
          ({ allowed: kinds }) => (kinds ? [kinds] : []),
        ),
      );
    if (isNullOnlyType(allowed))
      allowed = inferHiddenStructure(context, declarations) ?? allowed;
  }
  if (allowed.length === 0) return rejectUndetermined();
  if (context.capabilities.isBranchless) return allowed;
  const staticTypes = allowed;
  const mask = foldAllowedTypes(staticTypes);
  /** Read the kinds of a branch without a condition that the slot does not take; undefined where it takes them. */
  const readExcluded = (
    declaration: PropertyDeclaration,
  ): Optional<readonly SchemaTypeName[]> => {
    if (
      declaration.context !== DECLARATION_CONTEXT_DECLARATION ||
      declaration.gates.length ||
      declaration.role !== DECLARATION_ROLE_DECLARATION
    )
      return undefined;
    const types = readKinds(declaration);
    // A set of null alone has a bit of its own, which a set with null and another type has not (`TYPE_MASK`).
    const admitsNull =
      declaration.isAdmissionOnly &&
      isNullOnlyType(types) &&
      staticTypes.includes(SCHEMA_TYPE_NULL);
    if (!types || admitsNull) return undefined;
    const branchMask = foldAllowedTypes(types);
    return (branchMask & mask) !== branchMask ? types : undefined;
  };
  if (declarations.some(readExcluded)) {
    const [excluded] = orderUnconditional(
      context.fragments,
      declarations.filter(readExcluded),
    );
    throwBlueprintError(
      FormErrorCode.SharedNodeKindConflict,
      excluded.schemaPath,
      { staticTypes, branchTypes: readExcluded(excluded)! },
      context.options,
    );
  }
  return allowed;
};
