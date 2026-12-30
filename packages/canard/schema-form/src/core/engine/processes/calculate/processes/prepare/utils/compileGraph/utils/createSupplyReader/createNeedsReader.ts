import type {
  JoinedNeeds,
  Needs,
} from '../../../../../../../../foundations/utils/conditions/types/needs';
import type { GateInput } from '../../../../../../structures/contract/types/graphInput';
import { CONDITION_ANSWER_KEY } from '../../../../constants/gateCondition';
import type { CompileUnit } from '../../../../types/compileUnit';
import { isJoinedGate } from '../compileSelectionField/bindJoinedGate';
import { nameHeldGate } from './nameHeldGate';

/** Annotates the map; an argument-less `new Map()` would be `Map<any, any>`. */
type WaysByName = Map<string, readonly Needs[]>;

/**
 * Create what reads the conditions of a declaration as what it needs. An answer of the place that follows from others is met by each
 * of these.
 * @param answersBehind - The answers of the place from which others follow (`CompileUnit.answersBehind`).
 * @param note - Is given each condition that is asked alone, by its name, with the steps from the field to its host.
 * @returns A function from a list of conditions, told from a host so many steps out, to its needs; undefined for a list that
 *   contradicts itself. The ways of one joined condition are read once.
 */
export function createNeedsReader(
  answersBehind: CompileUnit['answersBehind'],
  note?: (name: string, gate: GateInput, climbSteps: number) => void,
): (gates: readonly GateInput[], around?: number) => Needs | undefined {
  const known: WaysByName = new Map();
  const readNeeds = (
    gates: readonly GateInput[],
    around = 0,
  ): Needs | undefined => {
    const fixed = new Map<string, boolean>();
    const joined: JoinedNeeds[] = [];
    for (const gate of gates) {
      const name = nameHeldGate(gate, around);
      const ways = readWays(gate, name, around);
      if (ways) {
        if (ways.length === 0) return undefined;
        joined.push({ name, ways });
        continue;
      }
      const plain = nameHeldGate({ ...gate, negated: false }, around);
      if (fixed.get(plain) === gate.negated) return undefined;
      fixed.set(plain, !gate.negated);
      note?.(plain, gate, around + gate.host.climbSteps);
    }
    return { fixed, joined };
  };
  const readWays = (
    gate: GateInput,
    name: string,
    around: number,
  ): readonly Needs[] | undefined => {
    const met = known.get(name);
    if (met) return met;
    const { condition, host } = gate;
    const behind =
      CONDITION_ANSWER_KEY in condition && answersBehind?.get(condition.answer);
    const ways = isJoinedGate(gate)
      ? gate.condition.lists.flatMap(
          (list) => readNeeds(list, around + host.climbSteps) ?? [],
        )
      : behind &&
        behind.map((answer): Needs => {
          const other = { ...gate, condition: { ...condition, answer } };
          return { fixed: new Map([[nameHeldGate(other, around), true]]), joined: [] };
        });
    if (ways) known.set(name, ways);
    return ways || undefined;
  };
  return readNeeds;
}
