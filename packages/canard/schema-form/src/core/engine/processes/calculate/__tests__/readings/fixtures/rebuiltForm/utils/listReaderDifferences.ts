import {
  CELL,
  SELECTION,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { RecursiveRead } from '../../../../../structures/graph/types/recursiveRead';
import type { State } from '../../../../../structures/state/types/state';
import { listDifference } from './listDifference';
import type { InstanceTree } from './readInstanceTree';
import { resolveCell } from './resolveCell';

const sort = (ids: Iterable<number>): number[] =>
  [...ids].sort((left, right) => left - right);

/**
 * Compare who reads an occurrence from another instance, and where each position cell leads, with the addresses the
 * rules were compiled with. Resolve a recursive argument from the tree independently of its saved external.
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
    const graph = state.template[map[0]!]!;
    for (const [local, id] of map.slice(0, graph.count).entries()) {
      if (state.instanceMap[id] !== map) {
        for (const reader of graph.readers[local]!)
          add(readers, id, map[reader]!);
        continue;
      }
      if (graph.formula[local] || graph.kind[local] === SELECTION)
        for (const read of graph.reads[local]!)
          if (read >= graph.count) {
            const binding = graph.recursiveReads?.get(read - graph.count);
            const supplier = binding
              ? resolveSupplier(state, map, binding)
              : map[read]!;
            differences.push(
              ...listDifference('supplier of ' + id, map[read], supplier),
            );
            for (const target of listTwins(state, supplier))
              add(readers, target, id);
          }
      if (graph.kind[local] !== CELL) continue;
      const cell = resolveCell(state, map, graph.position[local]!);
      differences.push(
        ...listDifference('places of ' + id, state.chain[id], cell.places),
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

/** Follow a recursive argument from the actual parent chain to its last reachable place. */
function resolveSupplier(
  state: State,
  map: readonly number[],
  { host, read }: RecursiveRead,
): number {
  let start = 'fromRoot' in read ? 0 : map[host]!;
  if ('climbSteps' in read)
    for (
      let level = 0;
      level < read.climbSteps && state.parent[start]! >= 0;
      level++
    )
      start = state.parent[start]!;
  const path = read.steps.map((step) =>
    Number.isSafeInteger(Number(step)) &&
    Number(step) >= 0 &&
    String(Number(step)) === String(step)
      ? Number(step)
      : step,
  );
  return resolveCell(state, [start], { array: 0, path }).places.at(-1)!;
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
