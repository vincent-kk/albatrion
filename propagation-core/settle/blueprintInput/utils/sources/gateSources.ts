import type { BlueprintGate } from '../../../../blueprint';
import type { GateInput } from '../../../types/engineContract/formInput';

/** The blueprint gate behind each gate input; filled by `describeBlueprint`, read by `readGate`. */
export const gateSources = new WeakMap<GateInput, BlueprintGate>();
