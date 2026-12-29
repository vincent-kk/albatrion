import type { GateInput } from '../../../../../../structures/contract/types/graphInput';
import type { PlaceAnswer } from '../../../../../../structures/graph/types/graphAdmission';
import { CONDITION_ANSWER_KEY } from '../../../../constants/gateCondition';
import type { CompileUnit } from '../../../../types/compileUnit';
import type { TemplatePlace } from '../../../../types/templatePlace';
import { bindAbsentAnswer } from './bindAbsentAnswer';
import { bindOutsideCondition } from './bindOutsideCondition';
import type { MetNeed, OutsideNeed } from './types/absentScope';
import type { Decision, RowReader } from './types/rowReader';

/** Reads in a row that is not there. */
export interface AbsentRowReader extends RowReader {
  /** What the row asked its place so far, by name. */
  readonly needs: ReadonlyMap<string, MetNeed>;
  /** Ask the place of the row for something. */
  readonly meet: (need: OutsideNeed) => unknown;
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
  const needs = new Map<string, MetNeed>();
  const note = <Given>(need: OutsideNeed, given: Given): Given => {
    needs.set(JSON.stringify(need), { need, given });
    return given;
  };
  const readQuestion = (question: number): Decision =>
    note(
      { question },
      around.readAnswer(unit.graph.answersAt!.get(id)![position!][question]),
    );
  const readArgument: RowReader['readArgument'] = (argument, depth) => {
    if (!('climbSteps' in argument))
      return note(
        { argument, depth },
        around.readArgument(argument, listDepth),
      );
    if (argument.climbSteps <= depth) return undefined;
    const climbSteps = argument.climbSteps - depth - 1;
    return note(
      { argument, depth },
      around.readArgument({ ...argument, climbSteps }, listDepth),
    );
  };
  const decideCondition: AbsentRowReader['decideCondition'] = (
    condition,
    depth,
  ) =>
    CONDITION_ANSWER_KEY in condition
      ? readQuestion(condition.answer)
      : bindOutsideCondition(condition, around.conditions, (argument) =>
          readArgument(argument, depth),
        );
  const known = new Map<number, Decision>();
  const bind = (occurrence: number): Decision => {
    const question = graph.answers?.get(occurrence);
    if (question !== undefined) return readQuestion(question);
    const bound = graph.boundGates?.get(occurrence);
    if (bound)
      return decideCondition(bound.input.condition, graph.depth[bound.host]);
    const { expression, field } = sites.get(occurrence)!;
    return decideCondition({ expression }, graph.depth[field]);
  };
  const decide = (occurrence: number): Decision => {
    const decision = known.get(occurrence) ?? bind(occurrence);
    known.set(occurrence, decision);
    return decision;
  };
  const answers = new Map<PlaceAnswer, Decision>();
  return {
    needs,
    meet: (need) =>
      'question' in need
        ? readQuestion(need.question)
        : readArgument(need.argument, need.depth),
    decide,
    decideCondition,
    readArgument,
    conditions: around.conditions,
    readAnswer: (answer) => {
      const decision = answers.get(answer) ?? bindAbsentAnswer(answer, decide);
      answers.set(answer, decision);
      return decision;
    },
  };
}
