import type { ModelValue } from '../../../../types/modelData';
import type { LoadProtection } from '../../../../types/sourceState';
import type { CanonicalLeafBinding } from '../../../types/canonicalLeafBinding';
import type { ProjectionState } from '../../../types/projectionState';
import type { projectField } from '../projectField';
import { projectChild } from '../utils/projectChild';
import { ensureProjectionRecipes } from './ensureProjectionRecipes';
import type { ChildRoute } from './projectionRecipe';

/**
 * Project a root child with its current static selection and installed scalar source.
 * @param state - Canonical projection of the layout being discovered
 * @param route - Authored root child routes, checked for one stable scalar binding
 * @param supplied - Parent's data for places without an installed source
 * @param load - Any protection carried by a parent opening
 * @param project - General field projection used when binding evidence is absent
 * @param bindings - Live source and selection evidence of the mount's root children
 * @returns The exact canonical child reading before any declaration runs
 */
export function projectCanonicalChild(
  state: ProjectionState,
  route: ChildRoute,
  supplied: ModelValue,
  load: LoadProtection | undefined,
  project: typeof projectField,
  bindings: Map<string, CanonicalLeafBinding>,
) {
  const [{ entry, parent }] = route.bindings;
  const name = route.path[0];
  const { host } = parent;
  if (
    typeof name !== 'string' ||
    route.bindings.length !== 1 ||
    !host ||
    !parent.isLive ||
    parent.isDormantLayout ||
    parent.groups?.length ||
    parent.origin ||
    parent.openingLoad ||
    parent.composesClosure ||
    load ||
    parent.sources !== state.input.sources ||
    entry.node.kind === 'object' ||
    entry.node.kind === 'array' ||
    entry.node.kind === 'union' ||
    entry.node.kind === 'virtual'
  )
    return projectChild(state, route, supplied, load, project);
  const slot = state.input.resolveSourceSlot(route.path, entry.node.id, parent.source.slot);
  const binding = bindings.get(slot);
  const instance = binding?.field.source.instance;
  if (
    binding &&
    binding.host === host &&
    binding.entry === entry &&
    binding.field.rank[0] === route.rank[0] &&
    binding.field.isRequired === (parent.requiredNames?.includes(name) === true) &&
    instance !== undefined &&
    state.input.previouslyLiveInstances.has(instance)
  ) {
    const { field, prepared } = binding;
    if (prepared)
      ensureProjectionRecipes(state.computed).set(field, {
        gateKeys: undefined,
        projectLeaf: (current) =>
          project(
            current,
            prepared.template,
            route.path,
            { ...parent, rank: route.rank },
            supplied,
            entry,
            prepared,
          ),
      });
    return field;
  }
  bindings.delete(slot);
  return projectChild(state, route, supplied, load, (...args) => {
    const field = project(...args);
    const prepared = args[6];
    const { held, source } = field;
    if (
      prepared &&
      field.isLive &&
      field.strategy === 'terminal' &&
      !field.terminalSource &&
      !field.transition &&
      source.storage !== 'split' &&
      source.lastStrategy !== 'branch' &&
      (held === null || (typeof held !== 'object' && typeof held !== 'function'))
    ) {
      const { hasDerive } = state.input.blueprint.capabilities;
      bindings.set(slot, {
        host,
        entry,
        field: {
          ...field,
          ...(!hasDerive && {
            declarations: field.declarations.slice(),
            selected: field.selected.slice(),
            facets: field.facets.slice(),
          }),
        },
        ...(hasDerive && { prepared }),
      });
    }
    return field;
  });
}
