// Frozen for judge W from src/core/engine/settle/solve/utils/view/createDefaultPlacesReader.ts at 544b08ba1.
import type { BlueprintNode } from '@/schema-form/core/engine/blueprint';
import type { InstanceId } from '@/schema-form/core/engine/settle/types/address';
import type { InputCopyState } from '@/schema-form/core/engine/settle/types/inputCopyState';
import type { ModelValue } from '@/schema-form/core/engine/settle/types/modelData';
import type { SolvedView } from '@/schema-form/core/engine/settle/types/solvedState';
import type { LoadProtection } from '@/schema-form/core/engine/settle/types/sourceState';
import { createProtectionTypeReader } from '../../../utils/loadProtection/createProtectionTypeReader';
import type { DefaultProjection } from '@/schema-form/core/engine/settle/solve/types/defaultProjection';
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
  instances: Pick<ReadonlyMap<string, InstanceId>, 'get'>,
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
