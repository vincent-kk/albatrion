import {
  type BlueprintGate,
  type FragmentWay,
  type GateWays,
  joinGates,
} from '../../../../../../../../../structures/blueprint';
import type {
  BoundDeclaration,
  ContributionInput,
  GateInput,
} from '../../../../../../../structures/contract/types/graphInput';
import type { PlaceCondition } from '../../../../../types/templatePlace';
import { isJoinedGate } from '../../compileSelectionField/bindJoinedGate';
import { createAnswerGate } from './createAnswerGate';
import type { Questions } from './createQuestions';
import { isAssumedAtFirst } from './isAssumedAtFirst';
import { isDecidedByFields } from './isDecidedByFields';
import { isOutside } from './isOutside';

/** Annotates the maps; an argument-less `new Map()` would be `Map<any, any>`. */
type ConditionsByWays = Map<object, PlaceCondition | undefined>;
/** The ways of a joined condition in the terms of the template, by the ways bound for the place. */
type BoundByWays = Map<object, readonly (readonly BlueprintGate[])[]>;

/**
 * Create what writes the conditions of the declarations at the root of a template in its own terms. A condition around the
 * template gives way to an answer of the place, and so does one of the property itself below a recursive property, which stays
 * with its place. Several ways whose conditions all lie around the template are one condition of the place, which its questions name.
 * @param asked - What the template asks its place; gains the questions.
 * @param known - The joined conditions of the blueprint (`joinGates`).
 * @param isRegion - Whether the template begins below a recursive property.
 */
export function createRootBinder(
  asked: Questions,
  known: Map<string, GateWays>,
  isRegion: boolean,
): (contribution: ContributionInput) => BoundDeclaration {
  const { questions, shared, ask, share } = asked;
  const outside: ConditionsByWays = new Map();
  const bound: BoundByWays = new Map();
  const answer = (index: number): BlueprintGate[] =>
    index < 0 ? [] : [createAnswerGate(index, asked)];
  /** Read a condition as one the place decides alone, undefined when it reads the row. */
  const readOutside = (gate: GateInput): PlaceCondition | undefined => {
    if (isOutside(gate)) return gate;
    if (!isJoinedGate(gate)) return undefined;
    const { lists } = gate.condition;
    if (outside.has(lists)) return outside.get(lists);
    const read = lists.map(readOutsideList);
    const isAround = read.every((list) => list !== undefined);
    const index = isAround ? share(read) : -1;
    const condition: PlaceCondition | undefined =
      index < 0
        ? undefined
        : {
            shared: index,
            isOfField: isDecidedByFields(shared[index]),
            ...(isAssumedAtFirst(shared[index]) && { isAssumed: true }),
          };
    outside.set(lists, condition);
    return condition;
  };
  const readOutsideList = (
    list: readonly GateInput[],
  ): readonly PlaceCondition[] | undefined => {
    const read = list.map(readOutside);
    return read.every((each) => each !== undefined) ? read : undefined;
  };
  /** Bind the ways of a joined condition once: several others can lead through it. */
  const bindLists = (
    lists: readonly (readonly BlueprintGate[])[],
    inputs: readonly (readonly GateInput[])[],
  ): readonly (readonly BlueprintGate[])[] => {
    const met =
      bound.get(inputs) ?? lists.map((list, way) => bind(list, inputs[way]));
    bound.set(inputs, met);
    return met;
  };
  /** The two lists are one: the authored conditions and the same ones bound for the place. */
  const bind = (
    gates: readonly BlueprintGate[],
    inputs: readonly GateInput[],
  ): readonly BlueprintGate[] => {
    const around: PlaceCondition[] = [];
    const kept = gates.flatMap((gate, index): readonly BlueprintGate[] => {
      const input = inputs[index];
      const condition = readOutside(input);
      if (condition) {
        around.push(condition);
        return [];
      }
      if (gate.kind === 'ways' && isJoinedGate(input))
        return joinGates(
          known,
          gate.schemaPath,
          bindLists(gate.condition.lists, input.condition.lists),
        );
      if (!isRegion) return [gate];
      const own = ask([[input]]);
      const { isNegated, schemaPath, ...rest } = gate;
      return [
        {
          ...rest,
          schemaPath: schemaPath + (isNegated ? '!' : ''),
          answer: {
            index: own,
            isImplied: questions[own].isImplied === true,
            authoredPaths: [schemaPath],
          },
        },
      ];
    });
    return around.length > 0 ? [...answer(ask([around])), ...kept] : kept;
  };
  return ({ authored: { declaration, ways: authored }, gates, ways }) => ({
    gates: bind(declaration.gates, gates),
    ways: ways.map(
      (way, index): FragmentWay => ({
        ...authored[index],
        gates: bind(authored[index].gates, way.gates),
      }),
    ),
  });
}
