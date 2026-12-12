import type { DeliveryInputScreen } from '@/schema-form/core/engine/settle/publish/utils/delivery/compareDeliveryEmissions';

import type { FieldNodeInputEmission, FieldNodeInputLifetime, FieldNodeRecord, Publication } from '../../../../record';
import type { FormEngine } from '../../../types/engineContract/formEngine';
import type { RecordBinding } from '../../types/recordBinding';
import { sameInputEmission } from '../readings/sameInputEmission';
import { releaseHeldInputEmission } from './releaseHeldInputEmission';
import { collectEmissionCandidates } from './utils/collectEmissionCandidates';
import { collectRefreshCauses } from './utils/collectRefreshCauses';
import { readEmissionReading } from './utils/readEmissionReading';
import { takeRefreshMembers } from './utils/takeRefreshMembers';

/** Comparison token for a position with no stored value (`FormEngine.readStored`'s `emptyItem`). */
const EMPTY_ITEM = Object.freeze({ emptyItem: true });

/**
 * Decide the input screens of one delivery of a root served by a contract engine (the product's RequestRefresh
 * decision, fed by `OperationOutcome.touches` and `relocations` through the staged refresh members, and by
 * `FormEngine.readStored`): each live lifetime with a current or held emission is touched when a member of the delivery
 * touched it, with the member's cause; an emission equal to the stored value needs nothing; a touched one whose shown
 * reading differs from the record's value asks a refresh. An emission that differs from what is stored stays held
 * until a later delivery shows it or its lifetime ends.
 * @param context - The completed delivery and its live root.
 * @param engine - The root's engine at the delivery's boundary.
 * @param binding - The root's records by lifetime.
 * @returns The screens of the fields with an emission; undefined when none has one.
 */
export function compareEngineEmissions<Self extends FieldNodeRecord<Self>>(context: Publication<Self>, engine: FormEngine,
  binding: RecordBinding<Self>): ReadonlyMap<Self, DeliveryInputScreen<Self>> | undefined {
  const runtime = context.root.runtime;
  const { inputEmissions, heldInputEmissions } = runtime;
  runtime.inputEmissions = undefined;
  const members = takeRefreshMembers(runtime, context);
  if (!inputEmissions?.length && !heldInputEmissions?.size) return undefined;
  const candidates = collectEmissionCandidates(context, engine, binding, inputEmissions, heldInputEmissions);
  if (!candidates.size) {
    runtime.heldInputEmissions = undefined;
    return undefined;
  }
  const causes = members.length > 0 && collectRefreshCauses(engine, binding, members, candidates.keys());
  const screens = new Map<Self, DeliveryInputScreen<Self>>();
  for (const [ref, emissions] of candidates) {
    const cause = causes ? causes.get(ref) : undefined;
    const wasTouched = cause !== undefined;
    const stored = engine.readStored(ref, EMPTY_ITEM);
    for (const emission of emissions) {
      const { node, value, lifetime } = emission;
      const key = lifetime ?? node;
      const previous = heldInputEmissions?.get(key);
      const screen = screens.get(node) ?? { touched: wasTouched, cause: cause ?? null, readingDiffers: false };
      screens.set(node, screen);
      if (!wasTouched && previous === emission) {
        (screen.unheld ??= []).push(emission);
        continue;
      }
      if (previous) releaseHeldInputEmission(heldInputEmissions, previous);
      if (sameInputEmission(stored, value, EMPTY_ITEM)) continue;
      if (wasTouched && !screen.readingDiffers && !sameInputEmission(node.__value__, readEmissionReading(node, value, engine, binding))) screen.readingDiffers = true;
      (screen.unheld ??= []).push(emission);
      holdEmission(runtime, key, emission);
    }
  }
  if (runtime.heldInputEmissions?.size === 0) runtime.heldInputEmissions = undefined;
  return screens;
}

function holdEmission<Self extends FieldNodeRecord<Self>>(runtime: Self['runtime'], key: Self | FieldNodeInputLifetime, emission: FieldNodeInputEmission<Self>): void {
  const held = (runtime.heldInputEmissions ??= new Map());
  held.set(key, emission);
  if (emission.lifetime) emission.lifetime.releaseHeldEmission = () => {
    releaseHeldInputEmission(held, emission);
    if (held.size === 0 && runtime.heldInputEmissions === held) runtime.heldInputEmissions = undefined;
  };
}
