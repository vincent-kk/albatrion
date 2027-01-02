import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';

import { bindFieldGates, mergeSelectedSchema } from '../../../../../compile';
import { copyDeclarationEvidence, type PropertyDeclaration, readHolder } from '../../../../../../structures/blueprint';
import type { BoundDeclaration, ContributionInput, EdgeInput, LayoutInput } from '../../../../structures/contract/types/graphInput';
import type { BuildScope, ChildBinding } from '../../types/buildScope';
import { readOwnDeclarations } from '../../../../structures/contract/utils/declarations/readOwnDeclarations';
import { compareAuthoredOrder } from './compareAuthoredOrder';
import { buildContribution } from './buildContribution';
import { buildGates } from './buildGates';
import { buildWays } from './buildWays';
import { createGivingReader } from './createGivingReader';
import { buildShape } from './buildShape';
import { indexLayoutPlaces } from './indexLayoutPlaces';
import { sameList } from '../../../../../../foundations/utils/compute/sameList';
import { isBareReference } from '../../../../../../foundations/utils/ranks/isBareReference';

/** A record while it is built. */
type Draft<Built> = { -readonly [Key in keyof Built]: Built[Key] };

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
  const contributions = own
    .filter(({ isValidationOnly }) => !isValidationOnly)
    .map((declaration) => buildContribution(scope, declaration, {
      node, host: { climbSteps: 0 }, isOwn: true,
    }))
    .concat(addressed)
    .sort(compareAuthoredOrder);
  const leads = (contributions.length < own.length + addressed.length ? own : [])
    .filter(({ isValidationOnly }) => isValidationOnly)
    .map((declaration) => ({
      id: declaration.fragmentId,
      readGiving: declaration.branch && createGivingReader(scope, declaration),
      ...(declaration.opens && { opens: declaration.opens }),
      ...(isBareReference(declaration.schema) && { isBareReference: true as const }),
      ways: buildWays(
        scope,
        scope.blueprint.fragments[declaration.fragmentId].ways,
      ),
    }));
  const holder = readHolder(scope.blueprint.schema, own, node.schemaPath, child.entry !== undefined);
  const isConstant = contributions.every(({ gates }) => gates.length === 0);
  let layout: LayoutInput | undefined;
  let layoutPlaces: ReadonlyMap<PropertyDeclaration, number> | undefined;
  const authored: Draft<EdgeInput['authored']> = { node, blueprint: scope.blueprint };
  if (child.entry) authored.entry = child.entry;
  if (child.host) authored.host = child.host;
  if (isConstant)
    authored.schema = mergeSelectedSchema(node, scope.blueprint, readOwnDeclarations(contributions), true);
  // A spread inside the literal would make the engine add what follows it one by one, for each edge.
  const edge: Draft<EdgeInput> = {
    authored: Object.freeze(authored),
    name: child.name,
    kind: child.kind,
    shape: buildShape(node),
    contributions: Object.freeze(contributions),
    layout: () => (layout ??= readLayout(child)),
    readLayoutPlace: (contribution: ContributionInput) => {
      layoutPlaces ??= indexLayoutPlaces(child);
      // What the parent addresses to the child names no field.
      return (
        layoutPlaces.get(contribution.authored.declaration) ??
        contributions.indexOf(contribution)
      );
    },
    rebind: (bindings: ReadonlyMap<ContributionInput, BoundDeclaration>) => {
      // A place without conditions around it says nothing new, and the children are built already.
      if ([...bindings].every(isAuthored)) return edge;
      const byDeclaration = new Map(
        [...bindings].map(([contribution, bound]) => [
          contribution.authored.declaration,
          bound,
        ]),
      );
      /** The declarations of the edge and those of its template are two copies of one list. */
      const bind = (declarations: readonly PropertyDeclaration[]) =>
        declarations.map((declaration, index) => {
          const bound = byDeclaration.get(own[index]);
          if (!bound) return declaration;
          const copy = { ...declaration, ...bound };
          copyDeclarationEvidence(declaration, copy);
          return bindFieldGates(copy);
        });
      const addressedHere = contributions
        .filter(({ authored: { declaration } }) => !own.includes(declaration))
        .map(
          (contribution): ContributionInput =>
            Object.freeze({
              ...contribution,
              gates: buildGates(scope, bindings.get(contribution)!.gates),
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
  };
  if (child.firstIndex !== undefined) edge.firstIndex = child.firstIndex;
  if (leads.length > 0) edge.leads = Object.freeze(leads);
  if (node.kind === NODE_TYPE_VIRTUAL && node.fields) edge.members = node.fields;
  if (holder !== undefined) edge.holder = holder;
  return Object.freeze(edge);
}

/** Tell whether a declaration stands under the conditions it was written with, by every way. */
const isAuthored = ([
  { authored: { declaration, ways: authored } },
  { gates, ways },
]: readonly [ContributionInput, BoundDeclaration]): boolean =>
  sameList(gates, declaration.gates) &&
  ways.every((way, index) => sameList(way.gates, authored[index].gates));
