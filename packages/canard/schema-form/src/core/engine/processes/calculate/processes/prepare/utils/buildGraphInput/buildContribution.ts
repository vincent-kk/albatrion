import { isPlainObject } from '@winglet/common-utils/filter';

import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';
import { DECLARATION_SCOPE_FRAGMENT } from '@/schema-form/core/engine/foundations/constants/declaration';
import { SCHEMA_GROUP } from '@/schema-form/core/engine/foundations/constants/schemaGroup';

import { REFERENCE_SETTING_PRIORITY } from '../../../../../../foundations/utils/selection/referenceSettingPriority';
import {
  readGatedBranch,
} from '../../../../../../structures/blueprint';
import type {
  BlueprintNode,
  PropertyDeclaration,
} from '../../../../../../structures/blueprint';
import type {
  ContributionInput,
  HostInput,
} from '../../../../structures/contract/types/graphInput';
import type { BuildScope } from '../../types/buildScope';
import { buildGates } from './buildGates';
import { buildWays } from './buildWays';
import { readControlFacets } from './readControlFacets';

/** How one declaration binds to the edge that carries it. */
interface ContributionBinding {
  /** The template of the carrying edge; its behavior rows answer for the declaration's kinds. */
  readonly node: BlueprintNode;
  /** Where the contribution's rules evaluate. */
  readonly host: HostInput;
  /** Name of the group a `virtual-member` gate edge enters. */
  readonly group?: string;
  /** True for the field's own declarations; false for controls and group elements its host addresses to it. */
  readonly isOwn: boolean;
  /** The member's position in its group's tuple and the tuple's length, for a group element. */
  readonly element?: { readonly index: number; readonly length: number };
  /** The controls authored at the declaration's address, for a group element whose schema keeps only its element controls. */
  readonly source?: Readonly<Record<string, unknown>>;
}

/**
 * Build one declaration bound to an edge. Only the field's own declarations state kinds and a strategy vote;
 * a control or element carries its author's rank and the facets its controls supply.
 * @param scope - The build's caches
 * @param declaration - The authored declaration, or the control or element bound to the child
 * @param binding - How it binds to the edge
 * @returns The frozen contribution
 */
export function buildContribution(
  scope: BuildScope,
  declaration: PropertyDeclaration & { readonly [REFERENCE_SETTING_PRIORITY]?: ContributionInput['referencePriority'] },
  binding: ContributionBinding,
): ContributionInput {
  const { schema, ownTypes, alternatives, within, opens, strategyVote } = declaration;
  const referencePriority = declaration[REFERENCE_SETTING_PRIORITY];
  // The copy of a tag that only admits its values holds none of its branch's conditions, so no setting may follow it.
  const facets: ReturnType<typeof readControlFacets> = declaration.isAdmissionOnly
    ? {}
    : readControlFacets(scope, schema, declaration.schemaPath, binding.source);
  const authoredWays = binding.isOwn
    ? (declaration.ways ??
      scope.blueprint.fragments[declaration.fragmentId].ways)
    : [];
  const gatedBranch = readGatedBranch(declaration);
  const isFragment = declaration.scope === DECLARATION_SCOPE_FRAGMENT;
  const controls: Readonly<Record<string, unknown>> | undefined =
    typeof schema === 'object' && isPlainObject(schema.controls) ? schema.controls : undefined;
  return Object.freeze({
    authored: Object.freeze({
      declaration,
      node: binding.node,
      ways: authoredWays,
    }),
    schemaPath: declaration.schemaPath,
    id: declaration.fragmentId,
    ways: buildWays(scope, authoredWays),
    ...(declaration.isMovable && { isMovable: true as const }),
    ...(referencePriority && { referencePriority }),
    ...(typeof schema === 'object' && schema.$ref !== undefined && isBareReference(schema) && { isBareReference: true as const }),
    ...(typeof schema === 'object' && schema.$ref !== undefined && statesOwnActive(declaration) && { hasActiveReference: true as const }),
    role: declaration.role,
    declarationContext: declaration.context,
    scope: declaration.scope,
    ...(declaration.isShapePart && { isShapePart: true as const }),
    admissionOnly: declaration.isAdmissionOnly === true,
    ...(declaration.isUnstatedTag && { isUnstatedTag: true as const }),
    inFragment: isFragment || declaration.isDeclaredInFragment === true,
    host: Object.freeze(binding.host),
    gates: Object.freeze(buildGates(scope, declaration.gates, binding.group)),
    ...(gatedBranch && { gatedBranch }),
    ...(binding.isOwn && ownTypes !== undefined && {
      kinds: Object.freeze({
        names: ownTypes,
        explicit: typeof schema === 'object' && schema.type !== undefined,
      }),
    }),
    ...(binding.isOwn && alternatives !== undefined && { alternatives }),
    ...(binding.isOwn && within !== undefined && { within }),
    ...(binding.isOwn && opens !== undefined && { opens }),
    ...(isFragment && controls?.unsetValue !== undefined && { unsetsHost: true }),
    ...(schema === false && { forbidding: true }),
    ...(binding.isOwn && strategyVote !== undefined && { strategy: strategyVote }),
    ...facets,
    ...(facets.derived && binding.element && {
      derived: Object.freeze({ ...facets.derived, element: Object.freeze(binding.element) }),
    }),
  });
}

/** Tell whether a declaration states an `active` of its own that is a condition. */
const statesOwnActive = ({ gates, schemaPath }: PropertyDeclaration): boolean => {
  const activePath = `${schemaPath}/${SCHEMA_GROUP.controls}/${CONTROL_KEY.active}`;
  return gates.some((gate) => gate.schemaPath === activePath);
};

/** Tell a schema with a reference that says nothing else. */
const isBareReference = (schema: Exclude<PropertyDeclaration['schema'], boolean>): boolean =>
  Object.keys(schema).length === 1;
