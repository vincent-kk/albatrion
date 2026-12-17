import type { Fn } from '@aileron/declare';

import { dispatchRelayInput } from '../../../engine';
import type { FieldNodeInputLifetime } from '../../../engine';
import { requireRuntimeFieldNode } from '../../runtime/requireRuntimeFieldNode';
import type { FieldNode, SetValueOption } from '../../type';

/**
 * Relay an overridden input callback through the binding-only engine channel.
 * @param node - Public input occurrence
 * @param input - Value or call-site updater
 * @param option - Replacement, merge, and automatic-write flags
 * @param relay - Callback receiving the evaluated input value
 * @param lifetime - Mounted input reporting this change
 * @returns Nothing; the dispatcher completes the synchronous batch
 */
export const relayFieldNodeInput = (
  node: FieldNode,
  input: unknown,
  option: SetValueOption,
  relay: Fn<[value: unknown, option: SetValueOption]>,
  lifetime?: FieldNodeInputLifetime,
): void =>
  dispatchRelayInput(
    requireRuntimeFieldNode(node),
    input,
    option,
    relay,
    lifetime,
  );
