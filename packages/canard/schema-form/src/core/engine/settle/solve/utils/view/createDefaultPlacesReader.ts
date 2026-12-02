import type { BlueprintNode } from '../../../../blueprint';
import type { InstanceId } from '../../../types/address';
import type { InputCopyState } from '../../../types/inputCopyState';
import type { SolvedView } from '../../../types/solvedState';
import type { LoadProtection } from '../../../types/sourceState';
import { createProtectionTypeReader } from '../../../utils/loadProtection/createProtectionTypeReader';
import type { ProjectedField } from '../../types/projectedField';
import { collectDefaultPlaces } from './collectDefaultPlaces';

/**
 * Defer default collection while retaining only the current solution's inputs.
 * @param root - Current projected root.
 * @param instances - Current slot-to-instance bindings.
 * @param loadTypes - Selected kinds in the initialization scope.
 * @param loadStrategies - Selected strategies in that scope.
 * @param inputTemplate - Authored root for default input copies.
 * @param inputState - Current sources and readings for those copies.
 * @param load - Effective load protection, including any strategy openings.
 * @returns One memoized reader shared by the view's default getters.
 */
export function createDefaultPlacesReader(
  root: ProjectedField,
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
      instances,
      createProtectionTypeReader(loadTypes, loadStrategies),
      inputTemplate,
      inputState,
      load,
    ));
}
