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
import { readInputEmission } from '../readings/readInputEmission';
import { readStoredSource } from '../readings/readStoredSource';
import { sameInputEmission } from '../readings/sameInputEmission';
import { collectInputRefreshCauses } from './collectInputRefreshCauses';
import { inputScreenMembers } from './inputScreenMembers';
import { releaseHeldInputEmission } from './releaseHeldInputEmission';
import {
  EMPTY_ITEM_COMPARISON,
  readInputComparisonLeaf,
} from './utils/readInputComparisonLeaf';

/** Observations of mounted inputs with an emission before or during a chain. */
export interface DeliveryInputScreen<Self> {
  /** Whether the chain addressed this field or changed one of its readings. */
  touched: boolean;
  /** Sole mounted emitter when every touch that contributed belongs to it. */
  cause: FieldNodeInputLifetime | null;
  /** Whether an unheld emission shows something different from the final reading. */
  readingDiffers: boolean;
  /** Emissions to release if publication replaces the shown reading. */
  unheld?: FieldNodeInputEmission<Self>[];
}

/**
 * Compare recent emissions with the source and reading at the delivery endpoint.
 * @param context - The completed chain and its live root.
 * @returns The touched and shown-reading facts for fields with a recent emission.
 */
export function compareDeliveryEmissions<Self extends FieldNodeRecord<Self>>(
  context: Publication<Self>,
): ReadonlyMap<Self, DeliveryInputScreen<Self>> | undefined {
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
      releaseHeldInputEmission(heldInputEmissions, emission);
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
      if (previous) releaseHeldInputEmission(heldInputEmissions, previous);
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
  const causes =
    members &&
    collectInputRefreshCauses(
      state,
      published.fields,
      members,
      candidates.keys(),
    );
  const screens = new Map<Self, DeliveryInputScreen<Self>>();
  for (const [instance, { field, emissions }] of candidates) {
    const cause = causes?.get(instance);
    const wasTouched = cause !== undefined;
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
      let screen = screens.get(node);
      if (!screen) {
        screen = {
          touched: wasTouched,
          cause: cause ?? null,
          readingDiffers: false,
        };
        screens.set(node, screen);
      }
      if (!wasTouched && previous === emission) {
        (screen.unheld ??= []).push(emission);
        continue;
      }
      if (previous) releaseHeldInputEmission(heldInputEmissions, previous);
      if (sameInputEmission(stored, value, EMPTY_ITEM_COMPARISON)) continue;
      if (
        wasTouched &&
        !screen.readingDiffers &&
        !sameInputEmission(
          node.__value__,
          readInputEmission(node, value, field, instances, published.fields),
        )
      )
        screen.readingDiffers = true;
      (screen.unheld ??= []).push(emission);
      const held = (runtime.heldInputEmissions ??= new Map());
      held.set(key, emission);
      if (lifetime)
        lifetime.releaseHeldEmission = () => {
          releaseHeldInputEmission(held, emission);
          if (held.size === 0 && runtime.heldInputEmissions === held)
            runtime.heldInputEmissions = undefined;
        };
    }
  }
  if (runtime.heldInputEmissions?.size === 0)
    runtime.heldInputEmissions = undefined;
  return screens;
}
