import {
  filter as filterArray,
  map as mapArray,
} from '@winglet/common-utils/array';

import type { Optional } from '@aileron/declare';

import { SCHEMA_TYPE_NULL } from '@/schema-form/constants/jsonSchemaTypes';

import { FormErrorCode } from '../../../../../../../../errors';
import { foldAllowedTypes } from '../../../../../../foundations/utils/nodeIdentity/foldAllowedTypes';
import { unionAllowedTypes } from '../../../../../../foundations/utils/nodeIdentity/unionAllowedTypes';
import type { AnalysisContext } from '../../../../types/analysis';
import type {
  PropertyDeclaration,
  SchemaTypeName,
} from '../../../../../../structures/blueprint';
import { isNullOnlyType } from '../../../../utils/allowedTypes/isNullOnlyType';
import { throwBlueprintError } from '../../../../utils/diagnostics/throwBlueprintError';
import type { KindReader } from './createKindReader';
import { inferHiddenStructure } from './inferHiddenStructure';
import { type KindSource, listKindSources } from './listKindSources';
import { listNullCompanions } from './listNullCompanions';
import { orderUnconditional } from './orderUnconditional';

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
  const sources = listKindSources(context, declarations, readKinds);
  const lifted = declarations.some(({ isAdmissionOnly }) => isAdmissionOnly)
    ? sources.find(({ allowed }) => allowed?.some((type) => type !== SCHEMA_TYPE_NULL))
    : undefined;
  /** Read the kinds of the groups that a source belongs to, each once: one for each way that brings a piece of null. */
  const readMasks = (source: KindSource): readonly number[] => {
    const { allowed = [] } = source;
    if (!isNullOnlyType(allowed)) return [foldAllowedTypes(allowed)];
    // A branch whose tag is null and one with another tag are one field, which takes null as well.
    const homes = lifted
      ? [lifted]
      : listNullCompanions(context, source, sources, declarations);
    return [
      ...new Set(homes.map((home) => foldAllowedTypes(home?.allowed ?? allowed))),
    ];
  };
  /** Name the first declaration that always applies and disagrees with those before it. */
  const refuse = (): void => {
    const kinds = new Map(
      sources.flatMap((source) =>
        source.allowed?.length && !source.declaration.gates.length
          ? [[source.declaration, source] as const]
          : [],
      ),
    );
    const [first, ...others] = orderUnconditional(context.fragments, [
      ...kinds.keys(),
    ]);
    const [mask] = readMasks(kinds.get(first)!);
    const excluded = others.find(
      (each) => readMasks(kinds.get(each)!)[0] !== mask,
    )!;
    throwBlueprintError(
      FormErrorCode.SharedNodeKindConflict,
      excluded.schemaPath,
      { types: kinds.get(excluded)!.allowed },
      context.options,
    );
  };
  for (const source of sources) {
    const { declaration, allowed } = source;
    if (!allowed?.length) {
      typelessOwners.push(declaration.id);
      continue;
    }
    const masks = readMasks(source);
    if (!declaration.gates.length) {
      if (ungatedMask !== undefined && ungatedMask !== masks[0]) refuse();
      ungatedMask = masks[0];
    }
    for (const mask of masks) {
      const group = groups.get(mask);
      if (group) {
        group.allowed = unionAllowedTypes([group.allowed, allowed]);
        group.declarations.push(declaration);
      } else groups.set(mask, { allowed, declarations: [declaration] });
    }
  }

  if (groups.size === 0) return rejectUndetermined();
  const [only] = groups.values();
  // Beside a group of another kind the container would be a second node of the address.
  if (groups.size === 1 && isNullOnlyType(only.allowed))
    only.allowed = inferHiddenStructure(context, declarations) ?? only.allowed;
  return mapArray([...groups.values()], (group) => {
    const members = new Set(typelessOwners);
    for (const { id } of group.declarations) members.add(id);
    return {
      ...group,
      declarations: filterArray(declarations, ({ id }) =>
        (owners?.get(id) ?? [id]).some((owner) => members.has(owner)),
      ),
    };
  });
};
