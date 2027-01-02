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
import { isNullOnlyType } from '../../../../../../foundations/utils/nodeIdentity/isNullOnlyType';
import { throwBlueprintError } from '../../../../utils/diagnostics/throwBlueprintError';
import type { KindReader } from './createKindReader';
import { joinUnconditional } from './groupVariantTypes/joinUnconditional';
import { inferHiddenStructure } from './inferHiddenStructure';
import { type KindSource, listKindSources } from './listKindSources';
import { listNullCompanions } from './listNullCompanions';
import { listSettled } from './listSettled';
import { listShapes } from './listShapes';
import { orderSources } from './orderSources';
import { orderUnconditional } from './orderUnconditional';

/** Annotates the map; an argument-less `new Map()` would be `Map<any, any>`. */
type GiversByKinds = Map<number, readonly number[]>;

/** The contributions of a slot that share a node. */
export interface VariantGroup {
  /** The types the node takes. */
  readonly allowedTypes: readonly SchemaTypeName[];
  /** The types of the field while nothing that applies states any, where a condition alone gives the node others (`layRoot`). */
  readonly staticTypes?: readonly SchemaTypeName[];
  /** The contributions the node merges. */
  readonly declarations: readonly PropertyDeclaration[];
  /** The fragments of the shapes that give the node its kinds (`BlueprintNode.kindGivers`); absent for the only node. */
  readonly givers?: readonly number[];
}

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
  evidence: KindReader,
): VariantGroup[] => {
  const { readKinds, rejectUndetermined } = evidence;
  if (declarations.length === 1) {
    const allowed = readKinds(declarations[0]);
    // Null alone can hide a structure, so only another kind settles the group at once.
    if (allowed?.length && !isNullOnlyType(allowed))
      return [{ allowedTypes: unionAllowedTypes([allowed]), declarations }];
  }
  const groups = new Map<
    number,
    { allowedTypes: readonly SchemaTypeName[]; declarations: PropertyDeclaration[]; givers: Set<number> }
  >();
  const typelessOwners: number[] = [];
  const owners = context.declarationOwners;
  let ungatedMask: Optional<number>;
  const listed = listKindSources(context, declarations, readKinds);
  const settled = listSettled(listed);
  const sources = joinUnconditional(
    context,
    orderSources(context, listed, declarations, settled),
    evidence,
  );
  const lifted = declarations.some(({ isAdmissionOnly }) => isAdmissionOnly)
    ? sources.find(({ allowedTypes }) => allowedTypes?.some((type) => type !== SCHEMA_TYPE_NULL))
    : undefined;
  /**
   * Read the groups that a source belongs to, by their kinds, and the shapes that give a group its kinds by it. A piece of null has a
   * group for each way that brings it, and gives none its kinds where another source does.
   */
  const readGroups = (source: KindSource): ReadonlyMap<number, readonly number[]> => {
    const { declaration, allowedTypes = [] } = source;
    if (!isNullOnlyType(allowedTypes)) {
      const shapes = listShapes(context, declaration, declarations, settled);
      return new Map([[foldAllowedTypes(allowedTypes), shapes.map(({ id }) => id)]]);
    }
    // A branch whose tag is null and one with another tag are one field, which takes null as well.
    if (lifted) return new Map([[foldAllowedTypes(lifted.allowedTypes), []]]);
    const joined: GiversByKinds = new Map();
    for (const { shape, companion } of listNullCompanions(context, source, sources, declarations, settled)) {
      const mask = foldAllowedTypes(companion?.allowedTypes ?? allowedTypes);
      joined.set(mask, [...(joined.get(mask) ?? []), ...(companion ? [] : [shape.id])]);
    }
    return joined;
  };
  const readMasks = (source: KindSource) => [...readGroups(source).keys()];
  /** Name the first declaration that always applies and disagrees with those before it. */
  const refuse = (): void => {
    const kinds = new Map(
      sources.flatMap((source) =>
        source.allowedTypes?.length && !source.declaration.gates.length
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
      { types: kinds.get(excluded)!.allowedTypes },
      context.options,
    );
  };
  for (const source of sources) {
    const { declaration, allowedTypes } = source;
    if (!allowedTypes?.length) {
      typelessOwners.push(declaration.id);
      continue;
    }
    const joined = readGroups(source);
    const masks = [...joined.keys()];
    if (!declaration.gates.length) {
      if (ungatedMask !== undefined && ungatedMask !== masks[0]) refuse();
      ungatedMask = masks[0];
    }
    for (const [mask, givers] of joined) {
      const group = groups.get(mask) ?? { allowedTypes, declarations: [], givers: new Set() };
      group.allowedTypes = unionAllowedTypes([group.allowedTypes, allowedTypes]);
      group.declarations.push(declaration);
      for (const giver of givers) group.givers.add(giver);
      groups.set(mask, group);
    }
  }

  if (groups.size === 0) return rejectUndetermined();
  const [only] = groups.values();
  // Beside a group of another kind the container would be a second node of the address.
  if (groups.size === 1 && isNullOnlyType(only.allowedTypes))
    only.allowedTypes =
      inferHiddenStructure(context, declarations) ?? only.allowedTypes;
  return mapArray([...groups.values()], (group) => {
    const members = new Set(typelessOwners);
    for (const { id } of group.declarations) members.add(id);
    return {
      allowedTypes: group.allowedTypes,
      declarations: filterArray(declarations, ({ id }) =>
        (owners?.get(id) ?? [id]).some((owner) => members.has(owner)),
      ),
      ...(groups.size > 1 && {
        givers: declarations.flatMap(({ id, fragmentId }) => (group.givers.has(id) ? [fragmentId] : [])),
      }),
    };
  });
};
