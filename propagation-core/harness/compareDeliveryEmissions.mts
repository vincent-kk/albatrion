// Loaded by harness/plugin.mts (Vitest) and harness/hook.mjs (node) at the product module's path
// `settle/publish/utils/delivery/compareDeliveryEmissions.ts`: the product's queuePublishedDelivery imports it. Each root
// keeps the refresh decision of the publisher that serves it: a contract engine's root goes to the copy's
// compareEngineEmissions, any other root to the product's own function, imported here under its absolute path, which
// both resolvers leave alone for this importer.
import { compareDeliveryEmissions as compareStoreEmissions } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/settle/publish/utils/delivery/compareDeliveryEmissions.ts';
import type { DeliveryInputScreen } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/settle/publish/utils/delivery/compareDeliveryEmissions.ts';

import type { FieldNodeRecord, Publication } from '../record/index.ts';
import { isEngineBinding } from '../settle/publish/utils/binding/isEngineBinding.ts';
import { compareEngineEmissions } from '../settle/publish/utils/delivery/compareEngineEmissions.ts';

/**
 * Decide the input screens of one delivery by the publisher that serves its root.
 * @param context - The completed delivery and its live root.
 * @returns The screens of the fields with an emission; undefined when none has one.
 */
export function compareDeliveryEmissions<Self extends FieldNodeRecord<Self>>(context: Publication<Self>): ReadonlyMap<Self, DeliveryInputScreen<Self>> | undefined {
  const state = context.root.runtime.settlementState;
  if (!isEngineBinding<Self>(state)) return compareStoreEmissions(context);
  return compareEngineEmissions(context, state.engine, state.binding);
}
