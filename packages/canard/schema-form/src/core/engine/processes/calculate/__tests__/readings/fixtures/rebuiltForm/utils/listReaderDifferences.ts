import {
  CELL,
  SELECTION,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { listDifference } from './listDifference';
import { resolveAnswer } from './listReaderDifferences/resolveAnswer';
import { resolveSupplier } from './listReaderDifferences/resolveSupplier';
import type { InstanceTree } from './readInstanceTree';
import { resolveCell } from './resolveCell';

const sort = (ids: Iterable<number>): number[] =>
  [...ids].sort((left, right) => left - right);

/**
 * Compare who reads an occurrence from another instance, and where each position cell leads, with the addresses the
 * rules were compiled with. Resolve a recursive argument and an answer of the place from the tree, independently of what
 * the instance saved.
 * @param state - The settled form; read only.
 * @param tree - Its instances.
 * @returns One line per difference.
 */
export function listReaderDifferences(
  state: State,
  { maps, ids }: InstanceTree,
): string[] {
  const differences: string[] = [];
  const readers = new Map<number, Set<number>>();
  const cells = new Map<number, Set<number>>();
  const watches = new Map<number, string[]>();
  const add = (
    column: Map<number, Set<number>>,
    target: number,
    reader: number,
  ): void => {
    column.set(target, (column.get(target) ?? new Set()).add(reader));
  };
  for (const map of maps) {
    const graph = state.contentTemplate[map[0]!]!;
    for (const [local, question] of graph.answers ?? []) {
      const supplier = resolveAnswer(state, map, question);
      const id = map[local]!;
      add(readers, supplier, id);
      differences.push(
        ...listDifference(
          'place that answers ' + id,
          map.forwardedAnswers?.get(local),
          supplier,
        ),
        ...listDifference(
          'answer of ' + id,
          state.solved[id],
          state.solved[supplier],
        ),
      );
    }
    for (const [local, id] of map.slice(0, graph.count).entries()) {
      // The property a region lies below is an occurrence of the instance around it.
      if (state.instanceMap[id] !== map) {
        for (const reader of graph.readers[local]!)
          add(readers, id, map[reader]!);
        continue;
      }
      if (graph.formula[local] || graph.kind[local] === SELECTION)
        for (const read of graph.reads[local]!)
          if (read >= graph.count) {
            const binding = graph.recursiveReads?.get(read - graph.count);
            const question = graph.answerReads?.get(read - graph.count);
            const supplier = binding
              ? resolveSupplier(state, map, binding, differences)
              : question !== undefined
                ? resolveAnswer(state, map, question)
                : map[read]!;
            if (binding || question !== undefined)
              differences.push(
                ...listDifference('supplier of ' + id, map[read], supplier),
              );
            for (const target of listTwins(state, supplier))
              add(readers, target, id);
          }
      if (graph.kind[local] !== CELL) continue;
      const address = graph.position[local]!;
      const cell = resolveCell(state, map, address);
      differences.push(
        ...listDifference('places of ' + id, state.chain[id], cell.places),
      );
      if (address.isRowQuestion)
        differences.push(
          ...listDifference(
            'row that ' + id + ' asks for',
            state.solved[id],
            cell.places.length > address.path.length,
          ),
        );
      for (const target of cell.read) add(cells, target, id);
      for (const [array, position] of cell.watched)
        watches.set(array, [
          ...(watches.get(array) ?? []),
          [position, id].join(),
        ]);
    }
  }
  for (const id of ids)
    differences.push(
      ...listDifference(
        'readers of ' + id,
        sort(state.extReaders[id] ?? []),
        sort(readers.get(id) ?? []),
      ),
      ...listDifference(
        'cells that read ' + id,
        sort(state.cellReaders[id] ?? []),
        sort(cells.get(id) ?? []),
      ),
      ...listDifference(
        'cells that pass ' + id,
        listWatches(state, id).sort(),
        (watches.get(id) ?? []).sort(),
      ),
    );
  return differences;
}

/** The occurrences that take turns at the address of a selection, or the one that is there. */
function listTwins(state: State, id: number): readonly number[] {
  const local = state.local[id]!;
  const plan = state.template[id]!.selections?.get(local);
  if (!plan || plan.occurrence === local) return [id];
  return plan.twins.map((twin) => state.instanceMap[id]![twin]!);
}

/** Spell the cells registered at an array as position and cell. */
function listWatches(state: State, array: number): string[] {
  return [...(state.watch[array] ?? [])].flatMap(([position, list]) =>
    list.map((cell) => [position, cell].join()),
  );
}
