import type { LoadProtection } from '../../../../types/sourceState';
import { readPathValue } from '../../../../utils/readings/readPathValue';
import type { ProjectionParent } from '../../../types/projectionParent';
import { prepareChildProjectionBindings } from './prepareChildProjectionBindings';
import type { ChildProjection } from './prepareChildProjectionBindings';
import type { CandidateChildBindings } from '../candidate/children/candidateBranch';

/**
 * Group every child edge by address before descending. Numeric positions and named properties have
 * separate token spaces even if they would print the same pointer.
 * @param layouts - Candidate layouts of the owning field, including dormant declarations
 * @param owner - Shared source, ancestor shape and frame
 * @param shape - Which kind and extent the owning field admits
 * @returns Named routes in authored order and item routes in position order
 */
export function groupChildProjections(
  layouts: CandidateChildBindings['layouts'],
  owner: Omit<ProjectionParent, 'isLive' | 'declarations'>,
  shape: CandidateChildBindings['shape'],
) {
  const named = new Map<string, ChildProjection[]>();
  const items = new Map<number, ChildProjection[]>();
  const visitBindings = prepareChildProjectionBindings(layouts, owner, shape);
  visitBindings((token, binding) => {
    const routes = typeof token === 'string' ? named.get(token) : items.get(token);
    if (routes) routes.push(binding);
    else if (typeof token === 'string') named.set(token, [binding]);
    else items.set(token, [binding]);
  });
  const opening = shape.opening;
  const scopes =
    opening &&
    [...(shape.isObjectBranch ? named.keys() : items.keys())].map((token) => [
      ...owner.source.path,
      token,
    ]);
  const load: LoadProtection | undefined = opening &&
    scopes && {
      scopes,
      enclosures: [
        {
          slot: owner.source.slot,
          path: owner.source.path,
          template: shape.template,
          value: opening.value,
        },
      ],
      anchors: scopes.map((path) => ({
        source: {
          slot: owner.source.slot,
          path,
          template: shape.template,
          value: readPathValue(opening.value, path.slice(-1)),
        },
        origin: { kind: 'input' },
      })),
    };
  return { named, items, load };
}
