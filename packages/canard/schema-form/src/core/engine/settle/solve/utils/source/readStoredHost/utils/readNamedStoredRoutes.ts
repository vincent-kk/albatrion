import type {
  BlueprintChildEntry,
  BlueprintNode,
} from '../../../../../../blueprint';
import { groupNamedStorageEntries } from '../../../../../utils/sources/groupNamedStorageEntries';

/** Name lookup scoped to the analyzed template, including deferred edges. */
const namedRoutes = new WeakMap<
  BlueprintNode,
  ReadonlyMap<string, readonly BlueprintChildEntry[]>
>();

/**
 * Reuse direct named bindings for the next read along a host's typed path.
 * @param template - One immutable authored layout.
 * @returns Named candidate edges indexed by literal property key.
 */
export function readNamedStoredRoutes(template: BlueprintNode) {
  let routes = namedRoutes.get(template);
  if (!routes) {
    template.materializeChildren?.();
    routes = groupNamedStorageEntries([template]);
    namedRoutes.set(template, routes);
  }
  return routes;
}
