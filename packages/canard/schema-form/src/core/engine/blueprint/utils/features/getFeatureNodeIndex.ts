import { getBlueprintDerived } from '../../../utils/cache/derivedRecords';
import { emptyReadonlyMap } from '../../../utils/emptyReadonlyMap';
import { emptyReadonlySet } from '../../../utils/emptyReadonlySet';
import type {
  Blueprint,
  BlueprintFeatureNodeIndex,
} from '../../types/blueprint';
import { buildFeatureNodeIndex } from './buildFeatureNodeIndex';

/** Static bounds retained only while their immutable blueprint remains reachable. */

/** No mutable memberships are published for independently proven absent features. */
const EMPTY_INDEX: BlueprintFeatureNodeIndex = Object.freeze({
  derivedNodes: emptyReadonlySet,
  getDerivedChildren: () => emptyReadonlySet,
  stateKeyNodes: emptyReadonlySet,
  stateKeyChildren: emptyReadonlyMap,
  watchNodes: emptyReadonlySet,
});

/**
 * Reuse declaration bounds without scanning authored schemas during feature passes.
 * @param blueprint - Finite immutable templates and referring declarations
 * @returns One shared index including inactive declarations and direct child layers
 */
export const getFeatureNodeIndex = (
  blueprint: Blueprint,
): BlueprintFeatureNodeIndex => {
  if (!blueprint.capabilities.hasState && !blueprint.capabilities.hasWatch &&
    !blueprint.capabilities.hasDerive)
    return EMPTY_INDEX;
  const record = getBlueprintDerived<
    'featureNodeIndex',
    { count: number; index: ReturnType<typeof buildFeatureNodeIndex> }
  >(blueprint);
  const cached = record.featureNodeIndex;
  if (cached?.count === blueprint.nodes.length) return cached.index;
  const index = buildFeatureNodeIndex(blueprint, cached?.count, cached?.index);
  record.featureNodeIndex = { count: blueprint.nodes.length, index };
  return index;
};
