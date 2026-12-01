import { find } from '../../../../navigation';
import type {
  FieldNodeInputEmission,
  FieldNodeInputLifetime,
  FieldNodeRecord,
  Publication,
} from '../../../../record';
import type { InstanceId } from '../../../types/address';
import type { FieldReading } from '../../../types/solvedState';
import { SettlementRecord } from '../../../utils/modelState/SettlementRecord';
import { readStoredSource } from '../readings/readStoredSource';
import { sameInputEmission } from '../readings/sameInputEmission';
import { collectTouchedInputFields } from './collectTouchedInputFields';
import { inputScreenMembers } from './inputScreenMembers';
import {
  EMPTY_ITEM_COMPARISON,
  readInputComparisonLeaf,
} from './utils/readInputComparisonLeaf';

/**
 * Close the emission ledger and decide only for inputs touched by the chain.
 * @param context - The completed chain and its live root.
 * @returns Overrides to endpoint comparison for inputs showing an emission.
 */
export function compareDeliveryEmissions<Self extends FieldNodeRecord<Self>>(
  context: Publication<Self>,
): ReadonlyMap<Self, boolean> | undefined {
  const { root } = context;
  const runtime = root.runtime;
  const { inputEmissions, heldInputEmissions, settlementState } = runtime;
  runtime.inputEmissions = undefined;
  const members = inputScreenMembers.get(context);
  inputScreenMembers.delete(context);
  if (
    (!inputEmissions?.length && !heldInputEmissions?.size) ||
    !(settlementState instanceof SettlementRecord)
  )
    return undefined;
  const { instances, state } = settlementState;
  const published = state.diagnostic ?? state.baseline;
  const last = new Map<
    Self | FieldNodeInputLifetime,
    FieldNodeInputEmission<Self>
  >();
  for (const [key, emission] of heldInputEmissions ?? []) {
    if (context.enteredNodes.has(emission.node))
      releaseHeldEmission(heldInputEmissions, emission);
    else last.set(key, emission);
  }
  for (const emission of inputEmissions ?? [])
    if (emission.lifetime?.active !== false)
      last.set(emission.lifetime ?? emission.node, emission);

  const candidates = new Map<
    InstanceId,
    { field: FieldReading; emissions: FieldNodeInputEmission<Self>[] }
  >();
  for (const [key, emission] of last) {
    const instance = instances.get(emission.node);
    const field =
      instance === undefined ? undefined : published.fields.get(instance);
    if (
      instance === undefined ||
      !field ||
      emission.lifetime?.active === false ||
      emission.node.isDetached ||
      find(root, field.context.dataPath) !== emission.node
    ) {
      const previous = heldInputEmissions?.get(key);
      if (previous) releaseHeldEmission(heldInputEmissions, previous);
      continue;
    }
    const sharing = candidates.get(instance);
    if (sharing) sharing.emissions.push(emission);
    else candidates.set(instance, { field, emissions: [emission] });
  }

  if (!candidates.size) {
    runtime.heldInputEmissions = undefined;
    return undefined;
  }
  const touched =
    members &&
    collectTouchedInputFields(
      state,
      published.fields,
      members,
      candidates.keys(),
    );
  const refresh = new Map<Self, boolean>();
  for (const [instance, { field, emissions }] of candidates) {
    const wasTouched = touched?.has(instance) === true;
    const stored =
      wasTouched ||
      emissions.some(
        (emission) =>
          heldInputEmissions?.get(emission.lifetime ?? emission.node) !==
          emission,
      )
        ? readStoredSource(
            state.blueprint,
            state.sources,
            published.fields,
            field,
            (source) =>
              readInputComparisonLeaf(
                source,
                published.fields,
                runtime.misfitPaths,
              ),
          )
        : undefined;
    for (const emission of emissions) {
      const { node, value, lifetime } = emission;
      const key = lifetime ?? node;
      const previous = heldInputEmissions?.get(key);
      if (!wasTouched && previous === emission) {
        if (!refresh.has(node)) refresh.set(node, false);
        continue;
      }
      if (previous) releaseHeldEmission(heldInputEmissions, previous);
      const isHeld = !sameInputEmission(stored, value, EMPTY_ITEM_COMPARISON);
      refresh.set(node, refresh.get(node) === true || (wasTouched && isHeld));
      if (!isHeld || wasTouched) continue;
      const held = (runtime.heldInputEmissions ??= new Map());
      held.set(key, emission);
      if (lifetime)
        lifetime.releaseHeldEmission = () => {
          releaseHeldEmission(held, emission);
          if (held.size === 0 && runtime.heldInputEmissions === held)
            runtime.heldInputEmissions = undefined;
        };
    }
  }
  if (runtime.heldInputEmissions?.size === 0)
    runtime.heldInputEmissions = undefined;
  return refresh;
}

/**
 * Remove an emission only while it is the one the input shows.
 * @param held - Publication ledger that may still hold the emission.
 * @param emission - Record and exact emission to remove.
 */
function releaseHeldEmission<Self>(
  held:
    | Map<Self | FieldNodeInputLifetime, FieldNodeInputEmission<Self>>
    | undefined,
  emission: FieldNodeInputEmission<Self>,
): void {
  const key = emission.lifetime ?? emission.node;
  if (held?.get(key) !== emission) return;
  held.delete(key);
  if (emission.lifetime) emission.lifetime.releaseHeldEmission = undefined;
}
