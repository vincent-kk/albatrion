import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { BlueprintGate } from '../../../types/node';
import { collectGateEvaluationReads } from './collectGateEvaluationReads';

/** Construction fields retain each kind's condition contract before reads are captured. */
type BlueprintGateInput = {
  [Kind in BlueprintGate['kind']]: Omit<
    Extract<BlueprintGate, { kind: Kind }>,
    'evaluationReads' | 'hostEdges'
  >;
}[BlueprintGate['kind']];

/**
 * Capture location-independent expression reads on a reusable gate.
 * @param gate - Kind-specific condition and authored fields at the current frame
 * @returns Frozen gate retaining its condition contract and expression read metadata
 */
export const createBlueprintGate = (gate: BlueprintGateInput): BlueprintGate =>
  Object.freeze({
    ...gate,
    hostEdges: EMPTY_ARRAY,
    ...(gate.appliesWhen === undefined
      ? {}
      : { appliesWhen: Object.freeze([...gate.appliesWhen]) }),
    evaluationReads:
      gate.kind === 'active'
        ? collectGateEvaluationReads(gate.condition)
        : // eslint-disable-next-line no-restricted-syntax -- Per-gate ownership; evaluationReads arrays are compared by reference.
          Object.freeze([]),
  });
