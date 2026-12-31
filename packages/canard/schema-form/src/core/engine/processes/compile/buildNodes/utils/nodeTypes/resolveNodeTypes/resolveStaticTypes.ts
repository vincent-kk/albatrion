import { map as mapArray } from '@winglet/common-utils/array';
import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { Optional } from '@aileron/declare';

import {
  DECLARATION_CONTEXT_DECLARATION,
  DECLARATION_ROLE_DECLARATION,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import { FormErrorCode } from '../../../../../../../../errors';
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
import { narrowToBranch } from './narrowToBranch';
import { orderUnconditional } from './orderUnconditional';
import { readFirstKinds } from './readFirstKinds';

/**
 * Resolve the kinds of a slot that always exists: the types that everything in effect without a condition states, else what the slot implies.
 * @param context - Root-local references and diagnostic collector
 * @param fixed - Contributions that always apply, at least one of them a declaration
 * @param declarations - Every contribution to the slot
 * @param readEvidence - Gives the kind reader of the slot, which is made when it is first asked for
 * @returns The admitted kinds in order
 * @throws When the types exclude each other or those of an open branch, or when nothing tells a kind
 */
export const resolveStaticTypes = (
  context: AnalysisContext,
  fixed: readonly PropertyDeclaration[],
  declarations: readonly PropertyDeclaration[],
  readEvidence: () => KindReader,
): readonly SchemaTypeName[] => {
  let allowed: Optional<readonly SchemaTypeName[]>;
  for (const declaration of fixed)
    allowed = narrow(context, allowed, declaration);
  if (allowed?.length === 0) {
    const written = orderUnconditional(context.fragments, fixed);
    return throwBlueprintError(
      FormErrorCode.AllOfTypeRedefinition,
      findExcluding(context, written).schemaPath,
      { declarations: mapArray(written, (item) => item.schemaPath) },
      context.options,
    );
  }
  const branches = context.capabilities.isBranchless
    ? EMPTY_ARRAY
    : declarations.filter(isOpenBranch);
  const staticTypes = allowed;
  const excluded = staticTypes
    ? branches.filter(
        (branch) =>
          narrowToBranch(staticTypes, branch, readEvidence())?.length === 0,
      )
    : EMPTY_ARRAY;
  if (excluded.length > 0) {
    const [branch] = orderUnconditional(context.fragments, excluded);
    return throwBlueprintError(
      FormErrorCode.SharedNodeKindConflict,
      branch.schemaPath,
      { staticTypes, branchTypes: readEvidence().readKinds(branch)! },
      context.options,
    );
  }
  // A field that states its types itself keeps them for its node, and a branch only narrows its value. Branches that exclude each
  // other leave the field without a value, which it reports itself, so they choose the node as if nothing stated a type.
  if (!allowed) {
    const shared = branches.reduce<Optional<readonly SchemaTypeName[]>>(
      (types, branch) => narrowToBranch(types, branch, readEvidence()),
      undefined,
    );
    if (shared?.length) allowed = shared;
  }
  if (!allowed) {
    // A definition can come under a condition first and without one behind the others.
    const [first] =
      fixed.length > 1 ? orderUnconditional(context.fragments, fixed) : fixed;
    allowed =
      readFirstKinds(context, first, declarations, readEvidence()) ??
      unionAllowedTypes(
        listKindSources(context, declarations, readEvidence().readKinds).flatMap(
          ({ allowed: kinds }) => (kinds ? [kinds] : []),
        ),
      );
    if (isNullOnlyType(allowed))
      allowed = inferHiddenStructure(context, declarations) ?? allowed;
  }
  return allowed.length > 0 ? allowed : readEvidence().rejectUndetermined();
};

/** Tell whether a declaration of the field stands in a branch that nothing chooses, below no condition. */
const isOpenBranch = ({
  context,
  gates,
  role,
}: PropertyDeclaration): boolean =>
  context === DECLARATION_CONTEXT_DECLARATION &&
  gates.length === 0 &&
  role === DECLARATION_ROLE_DECLARATION;

/** Leave of the types so far those that a declaration states as well. */
const narrow = (
  { options }: AnalysisContext,
  allowed: Optional<readonly SchemaTypeName[]>,
  { schema, schemaPath }: PropertyDeclaration,
): Optional<readonly SchemaTypeName[]> =>
  intersectAllowedTypes(allowed, readAllowedTypes(schema, schemaPath, options));

/** Find the first of declarations that exclude each other that leaves no type to those before it. */
function findExcluding(
  context: AnalysisContext,
  excluding: readonly PropertyDeclaration[],
): PropertyDeclaration {
  let allowed: Optional<readonly SchemaTypeName[]>;
  return excluding.find((declaration) => {
    allowed = narrow(context, allowed, declaration);
    return allowed?.length === 0;
  })!;
}
