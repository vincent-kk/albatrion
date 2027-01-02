import type {
  BlueprintGate,
  ContainerKind,
} from '../../../../../../structures/blueprint';
import type { AnalysisContext } from '../../../../types/analysis';
import type { BroughtDeclaration } from '../../../../types/verdict';
import { listInheritedGates } from '../../../../utils/children/listInheritedGates';
import { admitWays } from './listChildGates/admitWays';

/**
 * List the conditions under which a declaration gives the children of a container. On one way to it at least, every open
 * alternative around it has to take the container, which is one condition for each that conditions narrow: all children of all
 * declarations in it ask that one.
 * @param context - Keeps the joined conditions and what the ways to a declaration ask.
 * @param holders - The declarations of the node by their fragments.
 * @param declaration - The one of them that states the children.
 * @param kind - `object` for properties, `array` for positions.
 * @returns The conditions of the declaration with those of the alternatives behind them; undefined when it never gives any.
 */
export function listChildGates(
  context: Pick<
    AnalysisContext,
    'gateWays' | 'admissions' | 'fragments'
  >,
  holders: ReadonlyMap<number, BroughtDeclaration>,
  declaration: BroughtDeclaration,
  kind: ContainerKind,
): readonly BlueprintGate[] | undefined {
  if (!declaration.branch) return listInheritedGates(declaration.gates);
  const admission = admitWays(context, holders, declaration, kind);
  return (
    admission &&
    listInheritedGates([...admission.held, ...admission.askedGates])
  );
}
