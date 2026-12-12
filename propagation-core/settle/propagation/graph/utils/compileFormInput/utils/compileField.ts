import { K_ARRAY, K_BOOLEAN, K_NULL, K_NUMBER, K_OBJECT, K_STRING } from '../../../../../utils/kinds/kindBits';
import { NT_ARRAY, NT_BOOLEAN, NT_NULL, NT_NUMBER, NT_OBJECT, NT_STRING } from '../../../../constants/nodeTypes';
import { ARRAY, LEAF, OBJECT } from '../../../../constants/occurrenceKinds';
import type { StaticFlags } from '../../../../types/compiledForm';
import type { CompileUnit, PendingArray } from '../../../../types/compileUnit';
import { EMPTY_LIST } from '../../../../constants/empty';
import type { ContributionInput, EdgeInput } from '../../../../../types/engineContract/formInput';
import { addOccurrence } from './addOccurrence';
import { compileChildren } from './compileChildren';
import { isReferenceEdge } from './isReferenceEdge';
import { readContributionFeature } from './readContributionFeature';
import { readKindBits } from './readKindBits';
import { readStaticFlags } from './readStaticFlags';
import { selectFacets } from './selectFacets';
import { solveKinds } from './solveKinds';

const NODE_TYPES: Readonly<Record<number, number>> = { [K_STRING]: NT_STRING, [K_NUMBER]: NT_NUMBER, [K_BOOLEAN]: NT_BOOLEAN, [K_NULL]: NT_NULL, [K_OBJECT]: NT_OBJECT, [K_ARRAY]: NT_ARRAY };

/**
 * Compile the field an edge binds, and its children in layout order, into a unit's graph (MODEL 84, 86, 110-116): one
 * occurrence per field in preorder, its kinds by the type equation, its strategy by the votes of its facets, its static
 * flags and its required mark under the parent. An array field is a branch whose item and prefix templates are compiled
 * later, outermost first (`pending`); a template's root is its local occurrence 0 with the key ''. Refuses, by name,
 * the first fact outside the compiled scope.
 * @param unit - The unit being compiled; its graph and drafts grow with every compiled field.
 * @param edge - The edge that binds the field: a property, or an item or prefix edge at a template's root.
 * @param parent - The parent occurrence, -1 for the unit's root.
 * @param required - The names the parent requires; undefined for the unit's root.
 * @param pending - Collects the array fields whose templates are still to compile.
 * @returns The short name of the first unsupported feature, or undefined when the subtree compiled.
 */
export function compileField(unit: CompileUnit, edge: EdgeInput, parent: number, required: readonly string[] | undefined, pending: PendingArray[]): string | undefined {
  const { g, drafts } = unit;
  if (edge.kind === 'virtual') return 'virtualGroup';
  if (isReferenceEdge(unit, parent, edge)) return 'ref';
  for (const contribution of edge.contributions) {
    const feature = readContributionFeature(contribution);
    if (feature !== undefined) return feature;
  }
  const facets = selectFacets(edge.contributions);
  const solved = solveKinds(facets, edge.shape.kinds);
  if (solved.conflict) return 'typeConflict';
  const bits = readKindBits(solved.kinds);
  if (typeof bits === 'string') return bits;
  const { mask, rest, isObject } = bits;
  const kind = isObject ? OBJECT : rest === K_ARRAY ? ARRAY : LEAF;
  const parentDraft = drafts[parent];
  const segments = parentDraft ? [...parentDraft.segments, String(edge.name)] : [];
  const pointer = segments.length ? `/${segments.join('/')}` : '';
  const id = addOccurrence(g, kind, pointer, parent < 0 ? '' : String(edge.name), parent, segments.length);
  g.byPointer.set(pointer, [id]);
  g.ntype[id] = NODE_TYPES[rest];
  if (kind === LEAF) g.accept[id] = mask;
  if (parent >= 0) { g.children[parent].push(id); g.childByKey[parent]!.set(String(edge.name), [id]); }
  const flags: StaticFlags = readStaticFlags(facets);
  drafts[id] = Object.freeze({
    edge, selections: edge.contributions, facets, kinds: solved.kinds, strategy: kind === LEAF ? 'terminal' : 'branch',
    segments: Object.freeze(segments), isRequired: required?.includes(String(edge.name)) === true, flags,
  });
  if (kind === ARRAY) pending.push([unit, id, edge]);
  return isObject ? compileChildren(unit, edge, id, readRequiredNames(facets), pending, compileField) : undefined;
}

/** The names an object field's facets require, united in first-stated order; read for objects only. */
function readRequiredNames(facets: readonly ContributionInput[]): readonly string[] {
  const named: string[] = [];
  for (const facet of facets) for (const name of facet.required ?? EMPTY_LIST) if (!named.includes(name)) named.push(name);
  return named;
}
