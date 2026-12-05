import type { SolveInput } from '../../../../../types/solve';
import type { CheckpointVersion } from '../../../projection/candidate/rows/CheckpointRows';
import type { LayoutRelation } from '../relations/layoutRelation';

/**
 * Verify a completed acyclic formula's installed source and its compound read authority.
 * @param input - Installed caller sources and memory for the new Solve
 * @param graph - Selected equation relation that completed the proposal
 * @param ordinal - Earlier component leader carrying an uncertified sweep
 * @param checkpoint - Selected cells after the completed operation installed its advances
 * @returns Whether the retry can share compound read pages when its inputs are untouched.
 */
export function hasInstalledFormulaRetry(
  input: SolveInput, graph: LayoutRelation, ordinal: number, checkpoint: CheckpointVersion,
): boolean {
  if (graph.readerIds[ordinal] === undefined) return false;
  const component = graph.componentEntries[ordinal];
  if (typeof component === 'object' && component.members.length > 1 ||
    graph.edges[ordinal].includes(ordinal)) return false;
  const equation = graph.occurrences.read(ordinal);
  if (equation.kind !== 'derived') return false;
  const { slot } = equation.rule.source;
  const row = checkpoint.rows.read(graph.readerRows[ordinal]);
  const cell = row?.formula;
  const register = cell?.value;
  if (!cell?.compoundReadAuthority || Math.abs(cell.proof) !== graph.readerIds[ordinal] + 1 || !register) return false;
  const source = input.sources.get(slot);
  const instance = source?.instance;
  const key = instance === undefined ? undefined : input.memory.get(instance)?.derivedKey;
  return row?.source === source && source?.storage === 'whole' && instance !== undefined &&
    register.key.declaration === equation.rule.expression.schemaPath &&
    input.previouslyLiveInstances.has(instance) &&
    (key === register.key || key === cell.compoundReadAuthority) &&
    Object.is(source.value, register.value);
}
