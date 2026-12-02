import type { BlueprintChildEntry } from '../../../../../blueprint';
import type { ProjectionParent } from '../../../types/projectionParent';
import { readArrayBindings } from '../readArrayBindings';
import type { solveFieldProjection } from '../solveFieldProjection';

/** One route from the owner's templates to a single child address. */
interface ChildProjection {
  /** Concrete child edge with its authored gates. */
  readonly entry: BlueprintChildEntry;
  /** Parent frame and admission along this edge. */
  readonly parent: ProjectionParent;
}

/**
 * Group every child edge by address before descending. Numeric positions and named properties have
 * separate token spaces even if they would print the same pointer.
 * @param layouts - Candidate layouts of the owning field, including dormant declarations
 * @param owner - Shared source, ancestor shape and frame
 * @param shape - Which kind and extent the owning field admits
 * @returns Named routes in authored order and item routes in position order
 */
export function groupChildProjections(
  layouts: ReturnType<typeof solveFieldProjection>['layouts'],
  owner: Omit<ProjectionParent, 'isLive' | 'declarations'>,
  shape: {
    readonly template: number;
    /** Whether the solved owner's strategy determines which compiled routes can contribute. */
    readonly useSelectedStrategy?: boolean;
    readonly isObjectBranch: boolean;
    readonly isArrayBranch: boolean;
    readonly boundLength: number;
    readonly requestedLength: number;
  },
) {
  const named = new Map<string, ChildProjection[]>();
  const items = new Map<number, ChildProjection[]>();
  for (const { template, isLive, declarations } of layouts) {
    if (
      template.kind === 'virtual' ||
      (!shape.useSelectedStrategy && template.strategy !== 'branch')
    )
      continue;
    template.materializeChildren?.();
    const groups = template.childEntries.filter(
      ({ node }) => node.kind === 'virtual',
    );
    const isDormantLayout = !isLive && template.id !== shape.template;
    for (const entry of template.childEntries) {
      let routes = named.get(entry.name);
      if (!routes) named.set(entry.name, (routes = []));
      routes.push({
        entry,
        parent: {
          ...owner,
          isLive: isLive && shape.isObjectBranch,
          isDormantLayout,
          declarations,
          host: template,
          groups,
        },
      });
    }
    const prefixLength = template.prefixItems?.length ?? 0;
    const admitted = Math.max(prefixLength, shape.requestedLength);
    for (const { entries, position } of readArrayBindings(
      template,
      shape.boundLength,
    )) {
      if (!entries.length) continue;
      let routes = items.get(position);
      if (!routes) items.set(position, (routes = []));
      for (const entry of entries)
        routes.push({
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
  }
  return { named, items };
}
