import {
  CELL,
  SELECTION,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { listDifference } from './listDifference';
import type { InstanceTree } from './readInstanceTree';
import { resolveCell } from './resolveCell';

const sort = (ids: Iterable<number>): number[] =>
  [...ids].sort((left, right) => left - right);

/**
 * Compare who reads an occurrence from another instance, and where each position cell leads, with the addresses the
 * rules were compiled with. A recursion registers its readers as it meets them, so of a form with one only the cells
 * are compared.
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
  const watches = new Map<number, string[]>();
  const addReader = (target: number, reader: number): void => {
    readers.set(target, (readers.get(target) ?? new Set()).add(reader));
  };
  for (const map of maps) {
    const graph = state.template[map[0]!]!;
    for (const [local, id] of map.slice(0, graph.count).entries()) {
      if (state.instanceMap[id] !== map) continue;
      if (graph.formula[local] || graph.kind[local] === SELECTION)
        for (const read of graph.reads[local]!)
          if (read >= graph.count)
            for (const target of listTwins(state, map[read]!))
              addReader(target, id);
      if (graph.kind[local] !== CELL) continue;
      const cell = resolveCell(state, map, graph.position[local]!);
      differences.push(
        ...listDifference('places of ' + id, state.chain[id], cell.places),
      );
      for (const target of cell.read) addReader(target, id);
      for (const [array, position] of cell.watched)
        watches.set(array, [
          ...(watches.get(array) ?? []),
          [position, id].join(),
        ]);
    }
  }
  if (state.graph.hasRecursiveLayout) return differences;
  for (const id of ids)
    differences.push(
      ...listDifference(
        'readers of ' + id,
        sort(state.extReaders[id] ?? []),
        sort(readers.get(id) ?? []),
      ),
      ...listDifference(
        'cells among the readers of ' + id,
        sort(state.extReaders[id]?.cells ?? []),
        sort(
          [...(readers.get(id) ?? [])].filter(
            (reader) => state.kind[reader] === CELL,
          ),
        ),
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
