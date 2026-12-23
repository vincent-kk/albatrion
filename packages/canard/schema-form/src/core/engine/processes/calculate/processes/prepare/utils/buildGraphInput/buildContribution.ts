import { NODE_TYPE_UNION } from '@/schema-form/constants/fieldNodeTypes';

import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';

import {
  DECLARATION_SCOPE_NODE,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import { REFERENCE_SETTING_PRIORITY } from '../../../../../../foundations/utils/selection/referenceSettingPriority';
import {
  isFixedDeclaration,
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
import { readControlFacets } from './readControlFacets';

/** How one declaration binds to the edge that carries it. */
export interface ContributionBinding {
  /** The template of the carrying edge; its behavior rows answer for the declaration's kinds. */
  readonly node: BlueprintNode;
  /** Where the contribution's rules evaluate. */
  readonly host: HostInput;
  /** Name of the group a `virtual-member` gate edge enters. */
  readonly group?: string;
  /** Whether the contribution can change the target's kinds. */
  readonly perTarget: boolean;
  /** The conditions authored for the target itself (`collectFieldActives`). */
  readonly actives: ReadonlySet<string>;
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
  const { schema, ownTypes, strategyVote } = declaration;
  const referencePriority = declaration[REFERENCE_SETTING_PRIORITY];
  const row = binding.node.declarationRows?.get(declaration.id) ?? binding.node;
  const facets = readControlFacets(scope, schema, declaration.schemaPath, declaration.scope === DECLARATION_SCOPE_NODE, binding.source);
  const gatedBranch = readGatedBranch(declaration);
  return Object.freeze({
    authored: Object.freeze({ declaration, node: binding.node }),
    schemaPath: declaration.schemaPath,
    ...(referencePriority && { referencePriority }),
    role: declaration.role,
    declarationContext: declaration.context,
    admissionOnly: declaration.isAdmissionOnly === true,
    inFragment: declaration.isDeclaredInFragment === true,
    isFixed: isFixedDeclaration(declaration),
    host: Object.freeze(binding.host),
    gates: Object.freeze(buildGates(scope, declaration.gates, binding.perTarget, binding.actives, binding.group)),
    ...(declaration.gates.length > 0 && { authoredGate: true }),
    ...(gatedBranch && { gatedBranch }),
    ...(binding.isOwn && ownTypes !== undefined && {
      kinds: Object.freeze({
        names: ownTypes,
        explicit: typeof schema === 'object' && schema.type !== undefined,
        branchable: row.kind === SCHEMA_TYPE_OBJECT || row.kind === SCHEMA_TYPE_ARRAY || (row.kind === NODE_TYPE_UNION && row.hasUnionLayoutChildren === true),
      }),
    }),
    ...(schema === false && { forbidding: true }),
    ...(binding.isOwn && strategyVote !== undefined && { strategy: strategyVote }),
    ...facets,
    ...(facets.derived && binding.element && {
      derived: Object.freeze({ ...facets.derived, element: Object.freeze(binding.element) }),
    }),
  });
}
