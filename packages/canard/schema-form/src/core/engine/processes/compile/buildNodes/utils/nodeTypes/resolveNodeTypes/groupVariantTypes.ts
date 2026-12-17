import {
  filter as filterArray,
  map as mapArray,
} from '@winglet/common-utils/array';

import type { Optional } from '@aileron/declare';

import {
  DECLARATION_ROLE_DECLARATION,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import { FormErrorCode } from '../../../../../../../../errors';
import { foldAllowedTypes } from '../../../../../../foundations/utils/nodeIdentity/foldAllowedTypes';
import { unionAllowedTypes } from '../../../../../../foundations/utils/nodeIdentity/unionAllowedTypes';
import type { AnalysisContext } from '../../../../types/analysis';
import type {
  PropertyDeclaration,
  SchemaTypeName,
} from '../../../../../../structures/blueprint';
import { throwBlueprintError } from '../../../../utils/diagnostics/throwBlueprintError';
import type { KindReader } from './createKindReader';

/**
 * Group the contributions of a slot that exists only with its branches, one group per set of kinds.
 * @param context - Declaration owners and diagnostic collector
 * @param declarations - Every contribution to the slot
 * @param evidence - Kind reader of the slot
 * @returns The groups in first-seen order; a declaration without kinds of its own belongs to every group
 * @throws When ungated declarations disagree, or no declaration has kinds
 */
export const groupVariantTypes = (
  context: AnalysisContext,
  declarations: readonly PropertyDeclaration[],
  { readKinds, rejectUndetermined }: KindReader,
): {
  allowed: readonly SchemaTypeName[];
  declarations: readonly PropertyDeclaration[];
}[] => {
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
