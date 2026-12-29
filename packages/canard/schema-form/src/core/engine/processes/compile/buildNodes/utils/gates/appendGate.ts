import { describeGate } from '../../../../../structures/blueprint';
import type { BlueprintGate } from '../../../../../structures/blueprint';

/**
 * Append a gate with only the prerequisites the target still needs to check.
 * @param gates - The target's owned list of required clauses in its current frame.
 * @param gate - A gate in that same frame, shared across its applicable targets.
 */
export function appendGate(gates: BlueprintGate[], gate: BlueprintGate): void {
  const { appliesWhen } = gate;
  if (appliesWhen === undefined) {
    gates.push(gate);
    return;
  }
  const earlier = new Set(
    gates.map((item) => JSON.stringify(describeGate(item))),
  );
  const prerequisites = appliesWhen.filter(
    (item) => !earlier.has(JSON.stringify(describeGate(item))),
  );
  if (prerequisites.length === appliesWhen.length && prerequisites.length > 0) {
    gates.push(gate);
    return;
  }
  const { appliesWhen: _, ...clause } = gate;
  gates.push(
    Object.freeze({
      ...clause,
      ...(prerequisites.length > 0 && {
        appliesWhen: Object.freeze(prerequisites),
      }),
    }),
  );
}
