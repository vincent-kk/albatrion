import { joinPointer } from '@/schema-form/helpers/jsonPointer';
import {
  NODE_STRATEGY_BRANCH,
  NODE_STRATEGY_TERMINAL,
} from '@/schema-form/constants/fieldNodeStrategies';
import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';
import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';

import type { EdgeInput } from '../../../../../structures/contract/types/graphInput';
import {
  K_ARRAY,
  K_OBJECT,
} from '../../../../../structures/contract/utils/kinds/kindBits';
import { ARRAY, LEAF, OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { CompileUnit, PendingTemplate } from '../../../types/compileUnit';
import type { StaticFlags } from '../../../../../structures/graph/types/staticFlags';
import { readSelectedType } from '../../../../../structures/state/utils/selections/readSelectedType';
import { addOccurrence } from './addOccurrence';
import { compileFieldLayout } from './compileFieldLayout';
import { compileSelectionField } from './compileSelectionField';
import { compileVirtualField } from './compileVirtualField';
import { needsSelection } from './needsSelection';
import { noteMovable } from './standings/noteMovable';
import { DECLARATION_ROLE_DECLARATION } from '@/schema-form/core/engine/foundations/constants/declaration';
import { readBindingDeclaration } from './readBindingDeclaration';
import { readBindingFeature } from './readBindingFeature';
import { readContainerFeature } from './readContainerFeature';
import { readKindBits } from './readKindBits';
import { readStaticFlags } from './readStaticFlags';
import { readStorageKind } from './readStorageKind';
import { selectFacets } from './selectFacets';
import { solveKinds } from './solveKinds';
import { solveSelectedKinds } from './solveSelectedKinds';

/** The default route is fixed by the admitted container bits except where both layouts exist. */
const FIXED_ROUTES: Readonly<Partial<Record<number, number>>> = {
  0: LEAF,
  [K_OBJECT]: OBJECT,
  [K_ARRAY]: ARRAY,
};

/**
 * Compile the field an edge binds, and its children in layout order, into a unit's graph: one
 * occurrence per field in preorder, its kinds by the type equation, its strategy by the votes of its facets, its static
 * flags and its required mark under the parent. An array field is a branch whose item and prefix templates are compiled
 * later, outermost first (`pending`). The root of the form and that of a row are compiled here with the key ''; the root
 * below a recursive property has the name of the property and comes from `compilePropertyRegion`. Refuses, by name, the
 * first fact outside the compiled scope.
 * @param unit - The unit being compiled; its graph and drafts grow with every compiled field.
 * @param edge - The edge that binds the field: a property, or an item or prefix edge at a template's root.
 * @param parent - The parent occurrence, -1 for the root of the form or of a row.
 * @param required - The names the parent requires; undefined for the unit's root.
 * @param pending - Collects the array fields whose templates are still to compile.
 * @param candidates - All edges of the address, in layout order.
 * @returns The short name of the first unsupported feature, or undefined when the subtree compiled.
 */
export function compileField(
  unit: CompileUnit,
  edge: EdgeInput,
  parent: number,
  required: readonly string[] | undefined,
  pending: PendingTemplate[],
  candidates: readonly EdgeInput[] = [edge],
): string | undefined {
  const { opensSourceRoutes, recursiveProperties: properties } =
    unit.compilation.admission;
  const shells = parent >= 0 && properties.size
    ? candidates.filter(
        (candidate) =>
          properties.has(readBindingDeclaration(candidate)) ||
          candidate.contributions.some(
            ({ role, schemaPath }) =>
              role === DECLARATION_ROLE_DECLARATION &&
              properties.has(schemaPath),
          ),
      )
    : undefined;
  if (needsSelection(unit, parent, candidates))
    return compileSelectionField(
      unit,
      candidates,
      parent,
      required,
      pending,
      compileField,
      shells,
    );
  const { graph, drafts } = unit;
  if (edge.kind === NODE_TYPE_VIRTUAL) return compileVirtualField(unit, edge, parent);
  const isPropertyShell = shells?.includes(edge) === true;
  const feature = readBindingFeature(unit, edge, parent, isPropertyShell);
  if (feature) return feature;
  const facets = selectFacets(edge.contributions);
  let hasAlternatives = false;
  for (const { alternatives } of edge.contributions)
    if (alternatives) hasAlternatives = true;
  // Only saves work: a field without alternatives has no other types than those of its declarations.
  const selected = hasAlternatives
    ? solveSelectedKinds(edge.contributions, facets, edge.shape.kinds)
    : undefined;
  const solved = selected ?? solveKinds(facets, edge.shape.kinds);
  // A field whose own types have nothing in common stands without a value, which a selection can say.
  if (solved.conflict)
    return compileSelectionField(
      unit,
      candidates,
      parent,
      required,
      pending,
      compileField,
      shells,
    );
  const bits = readKindBits(solved.kinds, opensSourceRoutes);
  if (typeof bits === 'string') return bits;
  const { mask, rest } = bits;
  const split = solved.isStated
    ? undefined
    : readContainerFeature(unit, candidates);
  if (split) return split;
  const kind =
    FIXED_ROUTES[rest & (K_OBJECT | K_ARRAY)] ?? readStorageKind(edge);
  const parentDraft = drafts[parent];
  const segments = parentDraft
    ? [...parentDraft.segments, String(edge.name)]
    : [];
  const pointer = joinPointer(segments);
  const id = addOccurrence(
    graph,
    kind,
    pointer,
    parent < 0 ? EMPTY_STRING : String(edge.name),
    parent,
    segments.length,
  );
  graph.ntype[id] = readSelectedType(solved.kinds);
  graph.accept[id] = mask;
  if (parent >= 0) {
    graph.children[parent].push(id);
    graph.childByKey[parent]!.set(String(edge.name), [id]);
  }
  const flags: StaticFlags = readStaticFlags(facets);
  drafts[id] = Object.freeze({
    edge,
    selections: edge.contributions,
    facets,
    typeSources: selected?.sources ?? facets,
    kinds: solved.kinds,
    ...(!solved.isStated && { takesEveryValue: true as const }),
    strategy: kind === LEAF ? NODE_STRATEGY_TERMINAL : NODE_STRATEGY_BRANCH,
    segments: Object.freeze(segments),
    isRequired: required?.includes(String(edge.name)) === true,
    flags,
  });
  // Without a selection the order below a declaration still follows its open ways.
  for (const { ways } of edge.contributions)
    if (ways.length > 1 && !unit.movableFields?.includes(id)) {
      noteMovable(unit, parent, candidates);
      (unit.movableFields ??= []).push(id);
    }
  return kind === LEAF
    ? undefined
    : compileFieldLayout(
        unit,
        edge,
        id,
        isPropertyShell,
        pending,
        facets,
        compileField,
      );
}
