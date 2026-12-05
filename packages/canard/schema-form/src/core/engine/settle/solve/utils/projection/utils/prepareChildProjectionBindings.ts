import { getItemEntries } from '../../../../../blueprint';
import type { BlueprintChildEntry, BlueprintNode } from '../../../../../blueprint';
import type { FieldPath } from '../../../../types/address';
import type { ProjectionParent } from '../../../types/projectionParent';
import type { CandidateChildBindings } from '../candidate/children/candidateBranch';
import { readArrayBindings } from '../readArrayBindings';

/** One route from the owner's templates to a single child address. */
export interface ChildProjection {
  /** Authored edge for the chosen child address. */
  readonly entry: BlueprintChildEntry;
  /** Parent frame and admission along this edge. */
  readonly parent: ProjectionParent;
}

/** Authored virtual edges are shared by all bindings of a template. */
const virtualEntries = new WeakMap<BlueprintNode, readonly BlueprintChildEntry[]>();

/**
 * Share each parent frame across the positions this layout will bind.
 * @param layouts - Candidate layouts contributing to the same parent address
 * @param owner - Source and condition frame shared by its child routes
 * @param shape - Bound and admitted extent of the owning projection
 * @returns The same ordered child binding visitor for a group or one demanded position
 */
export function prepareChildProjectionBindings(
  layouts: CandidateChildBindings['layouts'],
  owner: Omit<ProjectionParent, 'isLive' | 'declarations'>,
  shape: CandidateChildBindings['shape'],
) {
  const parents: (CandidateChildBindings['layouts'][number] & {
    readonly isDormantLayout: boolean;
    readonly parent: ProjectionParent;
  })[] = [];
  for (const { template, isLive, declarations } of layouts) {
    if (template.kind === 'virtual') continue;
    template.materializeChildren?.();
    let groups = virtualEntries.get(template);
    if (groups === undefined) {
      groups = template.childEntries.filter(({ node }) => node.kind === 'virtual');
      virtualEntries.set(template, groups);
    }
    const isDormantLayout = !isLive && template.id !== shape.template;
    const parent: ProjectionParent = {
      ...owner,
      isLive: isLive && shape.isObjectBranch,
      isDormantLayout,
      declarations,
      host: template,
      groups,
    };
    parents.push({ template, isLive, declarations, isDormantLayout, parent });
  }
  return (
    visit: (token: FieldPath[number], binding: ChildProjection) => void,
    requested?: { readonly token: FieldPath[number]; readonly ordinal: number },
  ): void => {
    for (const { template, isLive, declarations, isDormantLayout, parent } of parents) {
      const named = requested ? readNamedEntries(template, requested) : template.childEntries;
      for (const entry of named) visit(entry.name, { entry, parent });
      const prefixLength = template.prefixItems?.length ?? 0;
      const admitted = Math.max(prefixLength, shape.requestedLength);
      const items = requested
        ? typeof requested.token === 'number' &&
            requested.token < Math.max(shape.boundLength, prefixLength)
          ? [{ position: requested.token, entries: getItemEntries(template, requested.token) }]
          : []
        : readArrayBindings(template, shape.boundLength);
      for (const { entries, position } of items)
        for (const entry of entries)
          visit(position, {
            entry,
            parent: {
              ...owner,
              isLive: isLive && shape.isArrayBranch && position < admitted,
              isDormantLayout,
              declarations,
              itemEdge: position < prefixLength ? 'prefix' : 'item',
            },
          });
    }
  };
}

/**
 * Expand the authored named edges for one position.
 * @param template - Template supplying the real named positions
 * @param requested - Typed token and a hint from the preceding occurrence range
 */
function readNamedEntries(
  template: BlueprintNode,
  { token, ordinal }: { readonly token: FieldPath[number]; readonly ordinal: number },
): readonly BlueprintChildEntry[] {
  if (typeof token !== 'string') return [];
  const entry = template.childEntries[ordinal];
  return !template.hasPropertyCandidates && entry?.name === token
    ? [entry]
    : template.childEntries.filter(({ name }) => name === token);
}
