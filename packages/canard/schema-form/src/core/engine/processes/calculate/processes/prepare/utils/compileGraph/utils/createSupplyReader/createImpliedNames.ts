import type { GateInput } from '../../../../../../structures/contract/types/graphInput';
import { CONDITION_ANSWER_KEY } from '../../../../constants/gateCondition';
import type { CompileUnit } from '../../../../types/compileUnit';
import { isJoinedGate } from '../compileSelectionField/bindJoinedGate';
import { nameHeldGate } from './nameHeldGate';

/** A joined condition holds once all conditions of one of its lists do. */
interface Rule {
  /** The name of the joined condition. */
  readonly implied: string;
  /** How many conditions the list has. */
  readonly size: number;
}

/** Annotates the map; an argument-less `new Map()` would be `Map<any, any>`. */
type RulesByName = Map<string, Rule[]>;

/**
 * Create what adds to conditions that hold the joined ones that hold with them. A list is looked at only for a condition in it,
 * so a question costs what its own conditions lead to and not all ways.
 * @param gates - The conditions that can be asked for. The lists of the joined ones are followed at any depth.
 * @param answersBehind - The answers of the place from which others follow (`CompileUnit.answersBehind`).
 * @returns A function from the names of what holds to these names and those that follow (`nameHeldGate`).
 */
export function createImpliedNames(
  gates: readonly GateInput[],
  answersBehind: CompileUnit['answersBehind'],
): (names: readonly string[]) => ReadonlySet<string> {
  const rules: RulesByName = new Map();
  const always = new Set<string>();
  const met = new Set<string>();
  const add = (implied: string, list: readonly string[]): void => {
    const names = new Set(list);
    if (names.size === 0) always.add(implied);
    const rule: Rule = { implied, size: names.size };
    for (const name of names)
      rules.set(name, [...(rules.get(name) ?? []), rule]);
  };
  const follow = (gate: GateInput, around: number): void => {
    const implied = nameHeldGate(gate, around);
    if (met.has(implied)) return;
    met.add(implied);
    const { condition } = gate;
    if (CONDITION_ANSWER_KEY in condition)
      for (const answer of answersBehind?.get(condition.answer) ?? [])
        add(implied, [
          nameHeldGate({ ...gate, condition: { ...condition, answer } }, around),
        ]);
    if (!isJoinedGate(gate)) return;
    const host = around + gate.host.climbSteps;
    for (const list of gate.condition.lists) {
      add(implied, list.map((each) => nameHeldGate(each, host)));
      for (const each of list) follow(each, host);
    }
  };
  for (const gate of gates) follow(gate, 0);
  return (names) => {
    const held = new Set([...names, ...always]);
    const found = new Map<Rule, number>();
    // The set grows while it is read: a joined condition that holds can be in a list of another one.
    for (const name of held)
      for (const rule of rules.get(name) ?? []) {
        const count = (found.get(rule) ?? 0) + 1;
        found.set(rule, count);
        if (count === rule.size) held.add(rule.implied);
      }
    return held;
  };
}
