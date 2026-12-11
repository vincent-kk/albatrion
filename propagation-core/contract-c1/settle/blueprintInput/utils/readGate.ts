import type { BlueprintGate } from '../../../blueprint';
import type { GateInput } from '../../types/engineContract/formInput';
import { gateSources } from './sources/gateSources';

/**
 * Read the blueprint gate a gate input was bound from, for the validator-backed guard.
 * @param gate - A gate described by `describeBlueprint`
 * @returns The blueprint gate, with its host edges rebased onto the gated contribution's target
 * @throws Error when the gate was not described by `describeBlueprint`
 */
export function readGate(gate: GateInput): BlueprintGate {
  const source = gateSources.get(gate);
  if (!source) throw new Error('A gate was not described by describeBlueprint');
  return source;
}
