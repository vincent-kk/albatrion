import type { FieldNodeInputEmission, FieldNodeInputLifetime, FieldNodeRecord, Publication } from '../../../../../../../structures/record';
import type { Calculator, OccurrenceRef } from '../../../../../structures/contract/types/calculator';
import type { RecordBinding } from '../../../../../structures/binding/types/recordBinding';
import { releaseHeldInputEmission } from '../releaseHeldInputEmission';

/**
 * Collect the emissions a delivery screens, by live lifetime: the held emissions, except those of
 * a record that entered in this delivery (released), then this delivery's emissions of live inputs, the last per input;
 * an emission whose record no longer publishes a live lifetime is dropped and its held entry released.
 * @param context - The completed delivery.
 * @param engine - The engine at the delivery's boundary.
 * @param binding - The root's records by lifetime.
 * @param inputEmissions - This delivery's emissions, in order.
 * @param held - The emissions held from earlier deliveries; entries are released here.
 * @returns The emissions of each live lifetime, in screening order.
 */
export function collectEmissionCandidates<Self extends FieldNodeRecord<Self>>(context: Publication<Self>, engine: Calculator, binding: RecordBinding<Self>,
  inputEmissions: readonly FieldNodeInputEmission<Self>[] | undefined,
  held: Map<Self | FieldNodeInputLifetime, FieldNodeInputEmission<Self>> | undefined): Map<OccurrenceRef, FieldNodeInputEmission<Self>[]> {
  const last = new Map<Self | FieldNodeInputLifetime, FieldNodeInputEmission<Self>>();
  for (const [key, emission] of held ?? []) {
    if (context.enteredNodes.has(emission.node)) releaseHeldInputEmission(held, emission);
    else last.set(key, emission);
  }
  for (const emission of inputEmissions ?? []) if (emission.lifetime?.active !== false) last.set(emission.lifetime ?? emission.node, emission);
  const candidates = new Map<OccurrenceRef, FieldNodeInputEmission<Self>[]>();
  for (const [key, emission] of last) {
    const ref = binding.refs.get(emission.node);
    if (ref === undefined || !engine.read(ref) || emission.lifetime?.active === false || emission.node.isDetached || binding.records.get(ref) !== emission.node) {
      const previous = held?.get(key);
      if (previous) releaseHeldInputEmission(held, previous);
      continue;
    }
    const emissions = candidates.get(ref);
    if (emissions) emissions.push(emission);
    else candidates.set(ref, [emission]);
  }
  return candidates;
}
