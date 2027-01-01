import {
  type BlueprintGate,
  type FragmentWay,
  joinGates,
} from '../../../../../../structures/blueprint';
import type {
  BoundDeclaration,
  ContributionInput,
  GateInput,
  PlaceAnswers,
} from '../../../../structures/contract/types/graphInput';
import { CONDITION_WAYS_KEY } from '../../constants/gateCondition';
import type { BuildScope } from '../../types/buildScope';

/** Annotates the map; an argument-less `new Map()` would be `Map<any, any>`. */
type BoundByWays = Map<object, readonly (readonly BlueprintGate[])[]>;

/**
 * Create what writes the conditions of contributions in the terms of a template (`GraphInput.createDeclarationBinder`). The
 * authored conditions and those of the input are two spellings of one list, so what the place says of the second is written into
 * the first.
 * @param scope - The build's caches.
 * @param answers - What the place decides.
 */
export function createDeclarationBinder(
  { blueprint: { gateWays } }: Pick<BuildScope, 'blueprint'>,
  { isAround, ask, askOwn }: PlaceAnswers,
): (contribution: ContributionInput) => BoundDeclaration {
  const bound: BoundByWays = new Map();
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
  const bind = (
    gates: readonly BlueprintGate[],
    inputs: readonly GateInput[],
  ): readonly BlueprintGate[] => {
    const around = inputs.filter(isAround);
    const kept = gates.flatMap((gate, index): readonly BlueprintGate[] => {
      const input = inputs[index];
      if (around.includes(input)) return [];
      if (gate.kind === 'ways' && CONDITION_WAYS_KEY in input.condition)
        return joinGates(
          gateWays,
          gate.schemaPath,
          bindLists(gate.condition.lists, input.condition.lists),
        );
      const answer = askOwn?.(input);
      if (!answer) return [gate];
      const { isNegated, schemaPath, ...rest } = gate;
      return [
        {
          ...rest,
          schemaPath: schemaPath + (isNegated ? '!' : ''),
          answer: { ...answer, authoredPaths: [schemaPath] },
        },
      ];
    });
    return around.length > 0 ? [...ask(around), ...kept] : kept;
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
