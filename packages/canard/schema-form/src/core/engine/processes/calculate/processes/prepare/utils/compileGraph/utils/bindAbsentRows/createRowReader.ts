import type { GateInput } from '../../../../../../structures/contract/types/graphInput';
import type { GateCoordinate } from '../../../../../../structures/graph/types/selection';
import { holdsEnough } from '../../../../../../structures/state/utils/selections/holdsEnough';
import { standsInRelation } from '../../../../../../structures/state/utils/selections/standsInRelation';
import { CONDITION_ANSWER_KEY } from '../../../../constants/gateCondition';
import type { CompileUnit } from '../../../../types/compileUnit';
import type { TemplatePlace } from '../../../../types/templatePlace';
import { listOrderGates } from '../bindTemplateRoot/listOrderGates';
import { bindOutsideCondition } from './bindOutsideCondition';
import type { Decision, RowReader } from './types/rowReader';

/** Reads inside a row that is not there. */
interface AbsentRowReader extends RowReader {
  /** Read a decision of the template of the row. */
  readonly decide: (occurrence: number) => Decision;
  /**
   * Read a condition of a declaration.
   * @param depth - How far the field that the condition is asked at lies below the row.
   */
  readonly decideCondition: (
    condition: GateInput['condition'],
    depth: number,
  ) => Decision;
}

/**
 * Create what reads inside a row that is not there. What it asks of the outside goes to its list, and the row itself has nothing
 * to read. A condition is decided apart from those it waits for, because a declaration names every one of them.
 * @param unit - The unit of the list.
 * @param place - Where the list uses the template of the row.
 * @param around - Reads for the rows of the list.
 */
export function createRowReader(
  unit: CompileUnit,
  { id, position, template: { graph, sites } }: TemplatePlace,
  around: RowReader,
): AbsentRowReader {
  const listDepth = unit.graph.depth[id];
  const readArgument: RowReader['readArgument'] = (argument, depth) => {
    if (!('climbSteps' in argument))
      return around.readArgument(argument, listDepth);
    if (argument.climbSteps <= depth) return undefined;
    const climbSteps = argument.climbSteps - depth - 1;
    return around.readArgument({ ...argument, climbSteps }, listDepth);
  };
  const readQuestion = (question: number): Decision =>
    around.readAnswer(unit.graph.answersAt!.get(id)![position!][question]);
  const decideCondition: AbsentRowReader['decideCondition'] = (
    condition,
    depth,
  ) =>
    CONDITION_ANSWER_KEY in condition
      ? readQuestion(condition.answer)
      : bindOutsideCondition(condition, (argument) =>
          readArgument(argument, depth),
        );
  const known = new Map<number, Decision>();
  const bind = (occurrence: number): Decision => {
    const question = graph.answers?.get(occurrence);
    if (question !== undefined) return readQuestion(question);
    const bound = graph.boundGates?.get(occurrence);
    if (bound) return decideCondition(bound.input.condition, graph.depth[bound.host]);
    const { expression, field } = sites.get(occurrence)!;
    return decideCondition({ expression }, graph.depth[field]);
  };
  const decide = (occurrence: number): Decision => {
    const decision = known.get(occurrence) ?? bind(occurrence);
    known.set(occurrence, decision);
    return decision;
  };
  return {
    decide,
    decideCondition,
    readArgument,
    readAnswer: (answer) => {
      const { conditionLists, order } = answer;
      const gates = [
        ...conditionLists.flat(),
        ...listOrderGates(order?.pairs ?? []),
      ];
      const decisions = new Map(
        gates.map(({ occurrence }) => [occurrence, decide(occurrence)]),
      );
      return (facts) => {
        const holds = ({ occurrence, negated }: GateCoordinate) =>
          decisions.get(occurrence)!(facts) === !negated;
        return order
          ? standsInRelation(conditionLists, order, holds)
          : holdsEnough(answer, holds);
      };
    },
  };
}
