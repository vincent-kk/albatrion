import { isPlacedStanding } from '../../../../../../structures/state/utils/selections/isPlacedStanding';
import type { CompileUnit } from '../../../../types/compileUnit';
import { resolveArgument } from '../resolveArgument';
import { resolvePosition } from '../resolveArgument/resolveRead/utils/resolvePosition';
import type {
  Decision,
  ReadFact,
  ReadStanding,
  RowReader,
} from './types/rowReader';

/**
 * Create what reads for the rows of a list that is there.
 * @param unit - The unit of the list.
 * @param list - The list, at which every argument is read.
 * @param context - The occurrence of the context in the root unit.
 * @returns The reader, and the occurrences it reads, in the order in which a selection gets their values. One occurrence has one
 *   reader, by which two places are known to give the same.
 */
export function createListReader(
  unit: CompileUnit,
  list: number,
  context: number,
): { readonly consumedOccurrences: number[]; readonly reader: RowReader } {
  const consumed: number[] = [];
  const reads: ReadFact[] = [];
  const decisions: Decision[] = [];
  const standings: ReadStanding[] = [];
  const consume = (occurrence: number): number => {
    const at = consumed.indexOf(occurrence);
    return at < 0 ? consumed.push(occurrence) - 1 : at;
  };
  return {
    consumedOccurrences: consumed,
    reader: {
      readAnswer: ({ occurrence }) => {
        const at = consume(occurrence);
        return (decisions[at] ??= (facts) => facts[at] === true);
      },
      readStanding: ({ occurrence }) => {
        const at = consume(occurrence);
        return (standings[at] ??= (facts) => {
          const standing = facts[at];
          return isPlacedStanding(standing) ? standing : undefined;
        });
      },
      readArgument: (argument) => {
        const at = consume(resolveArgument(unit, argument, list, context));
        return (reads[at] ??= (facts) => facts[at]);
      },
      readRow: (place) => {
        const { compilation, graph } = unit;
        const at = consume(
          resolvePosition(compilation, graph, list, [place], true),
        );
        return (reads[at] ??= (facts) => facts[at]);
      },
      conditions: new Map(),
    },
  };
}
