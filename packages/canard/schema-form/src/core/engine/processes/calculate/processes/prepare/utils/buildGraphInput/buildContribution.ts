import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { isPlainObject } from '@winglet/common-utils/filter';

import { DECLARATION_SCOPE_FRAGMENT } from '@/schema-form/core/engine/foundations/constants/declaration';

import { isBareReference } from '../../../../../../foundations/utils/ranks/isBareReference';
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
import { createGivingReader } from './createGivingReader';
import { readChildren } from './readChildren';
import { liftReads } from './liftReads';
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

/** A contribution while it is built. */
type ContributionDraft = {
  -readonly [Key in keyof ContributionInput]: ContributionInput[Key];
};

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
  // A group element keeps its reads until groups are bound (`element`).
  const lifted = binding.isOwn || binding.element ? facets : liftReads(facets, binding.host.climbSteps);
  const authoredWays = binding.isOwn
    ? (declaration.ways ??
      scope.blueprint.fragments[declaration.fragmentId].ways)
    : [];
  const gatedBranch = readGatedBranch(declaration);
  const readGiving =
    binding.isOwn && declaration.branch
      ? createGivingReader(scope, declaration)
      : undefined;
  const isFragment = declaration.scope === DECLARATION_SCOPE_FRAGMENT;
  const controls: Readonly<Record<string, unknown>> | undefined =
    typeof schema === 'object' && isPlainObject(schema.controls) ? schema.controls : undefined;
  const gates =
    declaration.gates.length === 0
      ? EMPTY_ARRAY
      : Object.freeze(buildGates(scope, declaration.gates, binding.group));
  // Most fields have few of what follows the fixed ones, and a copy for each that is absent costs more than the rest.
  const contribution: ContributionDraft = {
    authored: Object.freeze({
      declaration,
      node: binding.node,
      ways: authoredWays,
    }),
    schemaPath: declaration.schemaPath,
    id: declaration.fragmentId,
    ways: buildWays(scope, authoredWays, gates.length > 0 ? { authoredGates: declaration.gates, bound: gates } : undefined),
    role: declaration.role,
    declarationContext: declaration.context,
    scope: declaration.scope,
    admissionOnly: declaration.isAdmissionOnly === true,
    inFragment: isFragment || declaration.isDeclaredInFragment === true,
    host: Object.freeze(binding.host),
    gates,
  };
  if (referencePriority) contribution.referencePriority = referencePriority;
  if (isBareReference(schema)) contribution.isBareReference = true;
  if (declaration.isShapePart) contribution.isShapePart = true;
  if (declaration.isUnstatedTag) contribution.isUnstatedTag = true;
  if (gatedBranch) contribution.gatedBranch = gatedBranch;
  if (binding.isOwn) {
    const isExplicit = typeof schema === 'object' && schema.type !== undefined;
    if (ownTypes !== undefined)
      contribution.kinds = Object.freeze({ names: ownTypes, explicit: isExplicit });
    // Most declarations are leaves, and they are asked nothing.
    const children =
      typeof schema === 'object' &&
      !declaration.isAlwaysHidden &&
      (schema.properties !== undefined || schema.items !== undefined || schema.prefixItems !== undefined)
        ? readChildren(schema)
        : undefined;
    if (children) contribution.children = children;
    if (alternatives !== undefined) contribution.alternatives = alternatives;
    if (within !== undefined) contribution.within = within;
    if (opens !== undefined) contribution.opens = opens;
    if (strategyVote !== undefined) contribution.strategy = strategyVote;
  }
  if (readGiving) contribution.readGiving = readGiving;
  if ((isFragment || !binding.isOwn) && controls?.unsetValue !== undefined)
    contribution.shouldUnsetHost = true;
  if (binding.element) contribution.isGroupElement = true;
  if (schema === false) contribution.forbidding = true;
  Object.assign(contribution, lifted);
  if (facets.derived && binding.element)
    contribution.derived = Object.freeze({
      ...facets.derived,
      element: Object.freeze(binding.element),
    });
  return Object.freeze(contribution);
}
