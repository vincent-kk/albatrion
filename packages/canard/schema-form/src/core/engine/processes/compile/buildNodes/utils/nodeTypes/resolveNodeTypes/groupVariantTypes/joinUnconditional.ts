import type { Optional } from '@aileron/declare';

import { SCHEMA_TYPE_NULL } from '@/schema-form/constants/jsonSchemaTypes';

import { FormErrorCode } from '../../../../../../../../../errors';
import {
  TYPE_MASK,
  foldAllowedTypes,
} from '../../../../../../../foundations/utils/nodeIdentity/foldAllowedTypes';
import { unionAllowedTypes } from '../../../../../../../foundations/utils/nodeIdentity/unionAllowedTypes';
import type { SchemaTypeName } from '../../../../../../../structures/blueprint';
import type { AnalysisContext } from '../../../../../types/analysis';
import { isNullOnlyType } from '../../../../../../../foundations/utils/nodeIdentity/isNullOnlyType';
import { throwBlueprintError } from '../../../../../utils/diagnostics/throwBlueprintError';
import type { KindReader } from '../createKindReader';
import type { KindSource } from '../listKindSources';
import { narrowToBranch } from '../narrowToBranch';
import { findExcludingBranch } from './findExcludingBranch';

/**
 * Give the sources of a slot that apply without a condition one set of kinds, since all of them apply at the same time: of their kinds
 * those that every stated type shares, else all that they imply. A source of null alone keeps its own, which joins the group of another one.
 * @param context - Orders the declarations for the report.
 * @param sources - The sources in order.
 * @param evidence - The kind reader of the slot.
 * @returns The sources in the same order; the same list where fewer than two apply so.
 * @throws SharedNodeKindConflict where the types that they state have nothing in common.
 */
export function joinUnconditional(
  context: AnalysisContext,
  sources: readonly KindSource[],
  evidence: KindReader,
): readonly KindSource[] {
  const joined = sources.filter(
    ({ declaration, allowedTypes }) =>
      allowedTypes !== undefined &&
      allowedTypes.length > 0 &&
      declaration.gates.length === 0 &&
      !isNullOnlyType(allowedTypes),
  );
  if (joined.length < 2) return sources;
  const branches = joined.map(({ declaration }) => declaration);
  const shared = branches.reduce<Optional<readonly SchemaTypeName[]>>(
    (types, branch) => narrowToBranch(types, branch, evidence),
    undefined,
  );
  if (shared?.length === 0) {
    const branch = findExcludingBranch(context, branches, evidence);
    return throwBlueprintError(
      FormErrorCode.SharedNodeKindConflict,
      branch.schemaPath,
      { types: evidence.readKinds(branch) },
      context.options,
    );
  }
  const mask = shared && foldAllowedTypes(shared);
  const allowed = unionAllowedTypes(
    joined.flatMap(({ allowedTypes: kinds }) => (kinds ? [kinds] : [])),
  ).filter(
    (type) =>
      mask === undefined ||
      type === SCHEMA_TYPE_NULL ||
      (TYPE_MASK[type] & mask) !== 0,
  );
  return sources.map((source) =>
    joined.includes(source) ? { ...source, allowedTypes: allowed } : source,
  );
}
