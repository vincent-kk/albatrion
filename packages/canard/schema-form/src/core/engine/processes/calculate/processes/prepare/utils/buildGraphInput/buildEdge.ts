import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';

import { mergeSelectedSchema } from '../../../../../compile';
import { copyDeclarationEvidence, type PropertyDeclaration, readHolder } from '../../../../../../structures/blueprint';
import type { BoundDeclaration, ContributionInput, EdgeInput, LayoutInput } from '../../../../structures/contract/types/graphInput';
import type { BuildScope, ChildBinding } from '../../types/buildScope';
import { readOwnDeclarations } from '../../../../structures/contract/utils/declarations/readOwnDeclarations';
import { bindGates } from './bindGates';
import { compareAuthoredOrder } from './compareAuthoredOrder';
import { buildContribution } from './buildContribution';
import { buildGates } from './buildGates';
import { emptyReadonlySet } from '../../../../../../foundations/utils/emptyReadonlySet';
import { buildShape } from './buildShape';
import { collectFieldActives } from './collectFieldActives';

/**
 * Build the edge that binds a child under its parent. The caller builds it once per pair (child entry or item
 * template at one position, the parent's own declaration list): the layout of a declaration list is built once, so a recursive
 * reference meets its pair's edge again. Its contributions are the child's own declarations (validation-only ones
 * left out) and what its parent addresses to it, in total order; its layout is read on first demand. When no
 * contribution carries a gate, the merge of its schema facets is made here, once, and kept on the edge.
 * @param scope - The build's caches
 * @param child - The child's binding
 * @param addressed - Controls and group elements the parent addresses to every candidate of this name
 * @param readLayout - Builds the children of an occurrence bound through a child binding
 * @returns The frozen edge
 */
export function buildEdge(
  scope: BuildScope,
  child: ChildBinding,
  addressed: readonly ContributionInput[],
  readLayout: (child: ChildBinding) => LayoutInput,
): EdgeInput {
  const { node, own } = child;
  const actives = collectFieldActives(own);
  const contributions = own
    .filter(({ isValidationOnly }) => !isValidationOnly)
    .map((declaration) => buildContribution(scope, declaration, {
      node, host: { climbSteps: 0 }, actives, isOwn: true,
    }))
    .concat(addressed)
    .sort(compareAuthoredOrder);
  const holder = readHolder(scope.blueprint.schema, own, node.schemaPath, child.entry !== undefined);
  const isConstant = contributions.every(({ gates }) => gates.length === 0);
  let layout: LayoutInput | undefined;
  const edge: EdgeInput = Object.freeze({
    authored: Object.freeze({
      node,
      blueprint: scope.blueprint,
      ...(child.entry && { entry: child.entry }),
      ...(child.host && { host: child.host }),
      ...(isConstant && { schema: mergeSelectedSchema(node, scope.blueprint.isAtomic, readOwnDeclarations(contributions), true) }),
    }),
    name: child.name,
    ...(child.firstIndex !== undefined && { firstIndex: child.firstIndex }),
    kind: child.kind,
    shape: buildShape(node),
    contributions: Object.freeze(contributions),
    ...(node.kind === NODE_TYPE_VIRTUAL && node.fields && { members: node.fields }),
    ...(holder !== undefined && { holder }),
    layout: () => (layout ??= readLayout(child)),
    readLayoutPlace: (contribution: ContributionInput) => {
      const index = own.indexOf(contribution.authored.declaration);
      // What the parent addresses to the child names no field.
      if (index < 0) return contributions.indexOf(contribution);
      return node.readLayoutPlaces?.()?.get(node.declarations[index].id) ?? index;
    },
    rebind: (kept: ReadonlyMap<ContributionInput, BoundDeclaration>) => {
      const byDeclaration = new Map(
        [...kept].map(([contribution, bound]) => [
          contribution.authored.declaration,
          { gates: bindGates(contribution, bound), layoutPlace: bound.layoutPlace },
        ]),
      );
      /** The declarations of the edge and those of its template are two copies of one list. */
      const bind = (declarations: readonly PropertyDeclaration[]) =>
        declarations.flatMap((declaration, index) => {
          const bound = byDeclaration.get(own[index]);
          if (!bound) return declaration.isValidationOnly ? [declaration] : [];
          const { id, layoutId = id } = bound.layoutPlace.authored.declaration;
          const copy = { ...declaration, gates: bound.gates, layoutId };
          copyDeclarationEvidence(declaration, copy);
          return [copy];
        });
      const addressedHere = contributions
        .filter(
          (contribution) =>
            kept.has(contribution) &&
            !own.includes(contribution.authored.declaration),
        )
        .map(
          (contribution): ContributionInput =>
            Object.freeze({
              ...contribution,
              gates: buildGates(
                scope,
                byDeclaration.get(contribution.authored.declaration)!.gates,
                emptyReadonlySet,
              ),
            }),
        );
      const bound = buildEdge(
        scope,
        {
          ...child,
          own: bind(own),
          // The children take their addresses from the template, which a reference elsewhere can share.
          node: node.rebind?.(bind(node.declarations)) ?? node,
        },
        addressedHere,
        readLayout,
      );
      // The entry of a row is looked up by the template its list was built with.
      const { schema } = bound.authored;
      return Object.freeze({
        ...bound,
        authored: Object.freeze({ ...edge.authored, schema }),
      });
    },
  });
  return edge;
}
