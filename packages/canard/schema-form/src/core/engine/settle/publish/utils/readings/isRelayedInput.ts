import type { FieldNodeRecord, FieldNodeRuntime } from '../../../../record';
import { sameModelValue } from '../../../utils/readings/sameModelValue';

/**
 * Match the last emitted input to its live, unmoved committed occurrence.
 * The engine stores a copy of caller input, so the committed value is compared with the emitted one by content,
 * for terminal and branch fields alike.
 * @param relays - Input records consumed by this settlement.
 * @param path - Changed source path under consideration for Refresh.
 * @returns Whether the field at `path` publishes the value its own input relayed, so its input keeps what it shows.
 */
export const isRelayedInput = <Self extends FieldNodeRecord<Self>>(
  relays: Readonly<NonNullable<FieldNodeRuntime<Self>['inputRelays']>>,
  path: string,
): boolean =>
  relays.some(
    (relay) =>
      relay.path === path &&
      relay.node.path === path &&
      !relay.node.isDetached &&
      !relay.node.isDisposed &&
      sameModelValue(relay.node.__value__, relay.value),
  );
