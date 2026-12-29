import type { GateInput } from '../../../../../../../structures/contract/types/graphInput';
import type { GateCoordinate } from '../../../../../../../structures/graph/types/selection';
import type { CompileUnit } from '../../../../../types/compileUnit';
import type { TemplatePlace } from '../../../../../types/templatePlace';
import { bindSelectionGate } from '../../compileSelectionField/bindSelectionGate';

/**
 * Bind the conditions around a template in the unit that uses it. A row stands one step below its list, and its
 * conditions tell their distance from the row. The questions of a place name the same conditions again and again, so each
 * one is bound once.
 * @param unit - The unit; gains the occurrences of the conditions.
 * @param place - Where it uses the template.
 * @param context - The occurrence of the context in the root unit.
 */
export function createConditionBinder(
  unit: CompileUnit,
  { id, position }: TemplatePlace,
  context: number,
): (gate: GateInput) => GateCoordinate {
  const known = new Map<GateInput, GateCoordinate>();
  return (gate) => {
    const bound =
      known.get(gate) ??
      bindSelectionGate(
        unit,
        id,
        position === undefined ? gate : raiseHost(gate),
        context,
      );
    known.set(gate, bound);
    return bound;
  };
}

/** Tell the distances of a condition from the list instead of the row. */
const raiseHost = (gate: GateInput): GateInput => ({
  ...gate,
  host: { ...gate.host, climbSteps: gate.host.climbSteps - 1 },
  prerequisites: gate.prerequisites.map(raiseHost),
});
