import type { FieldNodeRecord, Publication } from '../../../../record';
import { FieldNodeWriteKind } from '../../../../types/value';
import type { InstanceId } from '../../../types/address';
import type { SettlementInput } from '../../../types/operation';
import type { SettlementState } from '../../../types/settlementState';
import type { PublishedReadings } from '../../../types/solvedState';
import { readStoredSource } from '../readings/readStoredSource';

/**
 * Keep, for every field whose own input emitted in the open boundary, its stored source at the end of this member:
 * the target of an input's value write, whose written value is kept beside it, and each relay recorded in the batch
 * whose record still sits at the relayed path. Delivery compares them with the input's last emission. An updater's
 * result is computed inside the operation and is not received, so an input's updater keeps no written value.
 * @param context - Delivery workspace of this member; its target is the record the input wrote through
 * @param state - Committed sources of this member
 * @param published - Final readings of this member
 * @param instances - Bindings of public records to their lifetimes, already updated for this member
 * @param input - Operation of this member; only a value `write` carries the emitted value
 * @param kind - Caller transport; `Input` marks a write emitted by the target's own input
 */
export function recordEmissionSources<Self extends FieldNodeRecord<Self>>(
  context: Publication<Self>,
  state: SettlementState,
  published: PublishedReadings,
  instances: WeakMap<object, InstanceId>,
  input: SettlementInput,
  kind: FieldNodeWriteKind,
): void {
  const emitters: Self[] = [];
  if (kind === FieldNodeWriteKind.Input && input.kind === 'write') {
    context.writtenEmissions.set(context.target.path, input.write.value);
    emitters.push(context.target);
  }
  for (const relay of context.root.runtime.inputRelays ?? [])
    if (relay.node.path === relay.path) emitters.push(relay.node);
  for (const node of emitters) {
    const stored = readStoredSource(state, published, instances, node);
    if (stored) context.emissionSources.set(node.path, stored.value);
  }
}
