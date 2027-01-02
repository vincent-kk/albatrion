import {
  WRITE_ORIGIN_INPUT,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/operation';
import {
  WRITER_KIND_CALLER,
  WRITER_KIND_OWN_REACTION,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import { formatPath } from '../../../../../structures/state/utils/address/formatPath';
import type { FieldNodeInputLifetime, FieldNodeRecord, Publication } from '../../../../../../../structures/record';
import type { Calculator, OccurrenceRef, OperationInput } from '../../../../../structures/contract/types/calculator';
import type { SettledOutcome } from '../../../../../structures/contract/types/operationOutcome';
import type { RecordBinding } from '../../../../../structures/binding/types/recordBinding';
import { refreshMembers } from '../../delivery/refreshMembers';

/**
 * Stage what one settled outcome contributes to the input refresh decision (`RefreshMember`) on the delivery it joins (the open batch's edge, the runtime while the batch has none yet, else its own): the
 * caller's and other fields' touches by pointer, the emitting input of an input-origin write or update, and the lifetimes that
 * began or whose value (against the reading the record installed last) or source changed. Must run before the outcome's readings are recorded as installed.
 * The decision compares members only with an emission, open or held, at the delivery's end. Outside a batch the delivery is
 * this outcome alone and its own emission is already recorded (P0), so with no emission open or held now no member
 * is read and none is staged; inside a batch a later operation can still emit, so every outcome stages one.
 * @param delivery - The outcome's publication.
 * @param engine - The engine at the outcome's boundary.
 * @param input - The operation.
 * @param outcome - Its settled outcome.
 * @param binding - The root's binding, still holding the previously installed readings.
 * @param lifetime - The input lifetime of an input-origin operation (contract `write` and `update` members, `origin`).
 */
export function stageRefreshMember<Self extends FieldNodeRecord<Self>>(delivery: Publication<Self>, engine: Calculator, input: OperationInput,
  outcome: SettledOutcome, binding: RecordBinding<Self>, lifetime?: FieldNodeInputLifetime): void {
  const runtime = delivery.root.runtime;
  if (!runtime.batchDepth && !runtime.inputEmissions?.length && !runtime.heldInputEmissions?.size) return;
  const callerWrites = new Map<string, boolean>();
  const foreignWrites = new Map<string, boolean>();
  for (const { segments, isWhole, writer } of outcome.touches)
    if (writer !== WRITER_KIND_OWN_REACTION) (writer === WRITER_KIND_CALLER ? callerWrites : foreignWrites).set(formatPath(segments), isWhole);
  const changed = new Set<OccurrenceRef>([...outcome.arrivals, ...outcome.reloads, ...outcome.sourceChanges.map(({ ref }) => ref)]);
  for (const ref of outcome.readingChanges) if (!Object.is(binding.readings.get(ref)?.value, engine.read(ref)?.value)) changed.add(ref);
  const emitter = 'origin' in input && input.origin === WRITE_ORIGIN_INPUT && lifetime && typeof input.target === 'number' ? { ref: input.target, lifetime } : undefined;
  const key = runtime.batchDepth ? (runtime.pendingPublication ?? runtime) : delivery;
  const members = refreshMembers.get(key) ?? [];
  members.push({ callerWrites, foreignWrites, ...(emitter && { emitter }), changed });
  refreshMembers.set(key, members);
}
