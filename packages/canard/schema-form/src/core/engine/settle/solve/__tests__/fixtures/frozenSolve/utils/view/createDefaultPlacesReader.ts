// Frozen from 5d8267fd8 for the independent Solve oracle.
import type { BlueprintNode } from '../../../../../../../blueprint/index';
import type { InstanceId } from '../../../../../../types/address';
import type { InputCopyState } from '../../../../../../types/inputCopyState';
import type { ModelValue } from '../../../../../../types/modelData';
import type { SolvedView } from '../../../../../../types/solvedState';
import type { LoadProtection } from '../../../../../../types/sourceState';
import { createProtectionTypeReader } from '../../../../../../utils/loadProtection/createProtectionTypeReader';
import type { DefaultProjection } from '../../../../../types/defaultProjection';
import { collectDefaultPlaces } from './collectDefaultPlaces';

/**
 * Defer default collection while retaining only the current solution's inputs.
 * @param root - Pruned projection of default places in the current solution.
 * @param output - Published output of the same solution.
 * @param instances - Current slot-to-instance bindings.
 * @param loadTypes - Selected kinds in the initialization scope.
 * @param loadStrategies - Selected strategies in that scope.
 * @param inputTemplate - Authored root for default input copies.
 * @param inputState - Current sources and readings for those copies.
 * @param load - Effective load protection, including any strategy openings.
 * @returns One memoized reader shared by the view's default getters.
 */
export function createDefaultPlacesReader(
  root: DefaultProjection | undefined,
  output: ModelValue,
  instances: ReadonlyMap<string, InstanceId>,
  loadTypes: SolvedView['loadTypes'],
  loadStrategies: SolvedView['loadStrategies'],
  inputTemplate: BlueprintNode,
  inputState: InputCopyState,
  load: LoadProtection | undefined,
): () => ReturnType<typeof collectDefaultPlaces> {
  let defaults: ReturnType<typeof collectDefaultPlaces> | undefined;
  return () =>
    (defaults ??= collectDefaultPlaces(
      root,
      output,
      instances,
      createProtectionTypeReader(loadTypes, loadStrategies),
      inputTemplate,
      inputState,
      load,
    ));
}
