import {
  filter as filterArray,
  map as mapArray,
} from '@winglet/common-utils/array';

import type { Optional } from '@aileron/declare';

import {
  UNDETERMINED_SLOT_TYPE_GUIDANCE,
} from '@/schema-form/core/engine/processes/compile/buildNodes/constants/typeInferenceGuidance';
import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_CONTEXT_DECLARATION,
  DECLARATION_ROLE_DECLARATION,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import { FormErrorCode } from '../../../../../../../errors';
import { foldAllowedTypes } from '../../../../../foundations/utils/nodeIdentity/foldAllowedTypes';
import { unionAllowedTypes } from '../../../../../foundations/utils/nodeIdentity/unionAllowedTypes';
import type { AnalysisContext } from '../../../types/analysis';
import type {
  PropertyDeclaration,
  SchemaTypeName,
} from '../../../../../structures/blueprint';
import { intersectAllowedTypes } from '../../../utils/allowedTypes/intersectAllowedTypes';
import { readAllowedTypes } from '../../../utils/allowedTypes/readAllowedTypes';
import { throwBlueprintError } from '../../../utils/diagnostics/throwBlueprintError';
import { inferAllowedTypes } from './inferAllowedTypes';
import type { UnusableLiteral } from './inferLiteralTypes';

/**
 * Resolve the static restriction and dynamic-only kind groups for one property.
 * @param context - Root-local references and diagnostic collector
 * @param declarations - Contributions ordered independently of JSON key order
 * @returns One static group, or same-fold groups for dynamically declared variants
 */
export const resolveNodeTypes = (
  context: AnalysisContext,
  declarations: readonly PropertyDeclaration[],
): {
  allowed: readonly SchemaTypeName[];
  declarations: readonly PropertyDeclaration[];
}[] => {
  const fixed = context.capabilities.isBranchless
    ? declarations
    : filterArray(
        declarations,
        (declaration) =>
          declaration.context === DECLARATION_CONTEXT_CONJUNCTION && !declaration.gates.length,
      );
  /** Reuse each declaration's kind evidence across the static and dynamic paths. */
  let inferred:
    | Map<PropertyDeclaration, readonly SchemaTypeName[] | undefined>
    | undefined;
  let unusableLiteral: UnusableLiteral | undefined;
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
        ),
      );
    return inferred.get(declaration);
  };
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
  let staticOwner = false;
  for (let index = 0, count = fixed.length; index < count; index++) {
    const declaration = fixed[index];

    if (declaration.role === DECLARATION_ROLE_DECLARATION) {
      staticOwner = true;
      break;
    }
  }

  if (staticOwner) {
    let allowed: Optional<readonly SchemaTypeName[]>;
    for (const declaration of fixed) {
      allowed = intersectAllowedTypes(
        allowed,
        readAllowedTypes(
          declaration.schema,
          declaration.schemaPath,
          context.options,
        ),
      );
      if (allowed?.length === 0)
        return throwBlueprintError(
          FormErrorCode.AllOfTypeRedefinition,
          declaration.schemaPath,
          { declarations: mapArray(fixed, (item) => item.schemaPath) },
          context.options,
        );
    }
    if (!allowed) {
      allowed =
        readKinds(fixed[0]) ??
        unionAllowedTypes(
          declarations.flatMap((declaration) => {
            if (declaration.role !== DECLARATION_ROLE_DECLARATION) return [];
            const kinds = readKinds(declaration);
            return kinds ? [kinds] : [];
          }),
        );
    }
    if (allowed.length === 0) return rejectUndetermined();
    if (context.capabilities.isBranchless) return [{ allowed, declarations }];
    const mask = foldAllowedTypes(allowed);
    for (const declaration of declarations) {
      if (
        declaration.context !== DECLARATION_CONTEXT_DECLARATION ||
        declaration.gates.length ||
        declaration.role !== DECLARATION_ROLE_DECLARATION
      )
        continue;
      const types = readKinds(declaration);
      if (types) {
        const branchMask = foldAllowedTypes(types);
        if ((branchMask & mask) !== branchMask)
          throwBlueprintError(
            FormErrorCode.SharedNodeKindConflict,
            declaration.schemaPath,
            { staticTypes: allowed, branchTypes: types },
            context.options,
          );
      }
    }
    return [{ allowed, declarations }];
  }
  const groups = new Map<
    number,
    { allowed: readonly SchemaTypeName[]; declarations: PropertyDeclaration[] }
  >();
  const typelessOwners: number[] = [];
  const owners = context.declarationOwners;
  let ungatedMask: Optional<number>;
  for (const declaration of declarations) {
    if (declaration.role !== DECLARATION_ROLE_DECLARATION) continue;
    const allowed = readKinds(declaration);
    if (!allowed?.length) {
      typelessOwners.push(declaration.id);
      continue;
    }
    const mask = foldAllowedTypes(allowed);
    if (!declaration.gates.length) {
      if (ungatedMask !== undefined && ungatedMask !== mask)
        throwBlueprintError(
          FormErrorCode.SharedNodeKindConflict,
          declaration.schemaPath,
          { types: allowed },
          context.options,
        );
      ungatedMask = mask;
    }
    const group = groups.get(mask);
    if (group) {
      group.allowed = unionAllowedTypes([group.allowed, allowed]);
      group.declarations.push(declaration);
    } else groups.set(mask, { allowed, declarations: [declaration] });
  }

  if (groups.size === 0) return rejectUndetermined();
  return mapArray([...groups.values()], (group) => ({
    ...group,
    declarations: filterArray(declarations, (declaration) => {
      const owner = owners?.get(declaration.id) ?? declaration.id;
      return (
        typelessOwners.includes(owner) ||
        group.declarations.some((declaration) => declaration.id === owner)
      );
    }),
  }));
};
