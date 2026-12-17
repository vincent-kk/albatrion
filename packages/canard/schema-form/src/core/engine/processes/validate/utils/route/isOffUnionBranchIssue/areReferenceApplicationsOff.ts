import type {
  BlueprintSchema,
  SchemaFragment,
} from '../../../../../structures/blueprint';
import type { FieldNodeRecord } from '../../../../../structures/record';
import { isBelowOffBranch } from './isBelowOffBranch';
import { isOffBranch } from './isOffBranch';
import { readBoundFragments } from './readBoundFragments';
import type { RouteIndex } from './routeIndex';

/**
 * Check that a reference target has a bound application on the delivery chain and all such applications are off.
 * @param target - Authored schema of the reading's base.
 * @param node - Node that would receive the issue.
 * @param index - Applications at reference targets and fragment parents of the blueprint.
 * @param fragments - The blueprint's fragment table, indexed by id.
 * @param isActive - Committed branch evidence at a live host.
 * @returns True when the applications are known and at least one counted fragment is hosted on the chain, all of them off.
 */
export const areReferenceApplicationsOff = <Self extends FieldNodeRecord<Self>>(
  target: BlueprintSchema,
  node: Self,
  index: RouteIndex,
  fragments: readonly SchemaFragment[],
  isActive: (fragment: SchemaFragment, host: Self) => boolean,
): boolean => {
  if (typeof target !== 'object') return false;
  const sources = index.referenceApplications.get(target);
  if (!sources?.size || sources.has(null)) return false;
  let hasBoundFragment = false;
  for (let host: Self | null = node; host; host = host.__parent__) {
    for (const fragment of readBoundFragments(host, fragments)) {
      const schema = fragment.schema;
      if (typeof schema !== 'object' || !sources.has(schema)) continue;
      if (
        isActive(fragment, host) ||
        (!isOffBranch(fragment, host, fragments, isActive) &&
          !isBelowOffBranch(fragment, host, index.parents, fragments, isActive))
      )
        return false;
      hasBoundFragment = true;
    }
  }
  return hasBoundFragment;
};
