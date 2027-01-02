import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { BlueprintGate } from '../../types/node';

/** Construction fields retain each kind's condition contract at their authored host. */
type BlueprintGateInput = {
  [Kind in BlueprintGate['kind']]: Omit<
    Extract<BlueprintGate, { kind: Kind }>,
    'hostEdges'
  >;
}[BlueprintGate['kind']];

/**
 * Freeze a reusable gate at the frame where it was authored.
 * @param gate - Kind-specific condition and authored fields at the current frame
 * @returns Frozen gate retaining its condition and host edges
 */
export const createBlueprintGate = (gate: BlueprintGateInput): BlueprintGate =>
  Object.freeze(
    gate.appliesWhen === undefined
      ? { ...gate, hostEdges: EMPTY_ARRAY }
      : {
          ...gate,
          hostEdges: EMPTY_ARRAY,
          appliesWhen: Object.freeze([...gate.appliesWhen]),
        },
  );
