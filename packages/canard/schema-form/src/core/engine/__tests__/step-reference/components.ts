import { affectsRaw } from './affectsRaw';
import { arrayReadScopes } from './arrayReadScopes';
import type { ArrayReadScope } from './arrayReadScopes';
import { atOrBelow } from './atOrBelow';
import { canChangeTypes } from './canChangeTypes';
import type { Equation } from './equations';
import { readNodeType } from './readNodeType';
import type { Field } from './types';

/** A strongly connected declaration group. */
interface Component {
  /** Runtime declaration indices in authored sweep order. */
  members: number[];
  /** Whether the declarations must be swept to stability. */
  isLoop: boolean;
  /** Indices of components whose registers this component reads. */
  predecessors: number[];
  /** Direct declaration read edges whose readers lie in this component. */
  readEdgeCount: number;
}

/**
 * Form the condensation graph of the current declarations.
 * @param declarations - Complete list of runtime declarations and their potential effects.
 * @param fields - Layout used to locate reads hidden by array trimming.
 * @param deferToDefaults - Whether selected defaults can suspend a derived rule.
 * @param checksInitialType - Whether selected kinds can protect an initial source.
 * @returns Equation predecessors, their components and whether any reads can be trimmed.
 */
export function components(
  declarations: Equation[],
  fields: readonly Field[],
  deferToDefaults?: (path: string) => boolean,
  checksInitialType?: (path: string) => boolean,
): { edges: number[][]; graph: Component[]; hasTrailingScopes: boolean } {
  const scopes = arrayReadScopes(fields);
  const edges = declarations.map((reader) =>
    declarations.flatMap((writer, index) =>
      reads(reader, writer, scopes, deferToDefaults, checksInitialType)
        ? [index]
        : [],
    ),
  );
  const groups = stronglyConnected(edges);
  const componentOf = new Map<number, number>();
  for (const [index, members] of groups.entries())
    for (const member of members) componentOf.set(member, index);
  const graph = groups.map((members, index) => ({
    members,
    isLoop:
      members.length > 1 ||
      members.some((member) => edges[member].includes(member)),
    readEdgeCount: members.reduce(
      (total, member) => total + edges[member].length,
      0,
    ),
    predecessors: [
      ...new Set(
        members
          .flatMap((member) => edges[member])
          .map((member) => componentOf.get(member))
          .filter(
            (component): component is number =>
              component !== undefined && component !== index,
          ),
      ),
    ],
  }));
  return { edges, graph, hasTrailingScopes: scopes.size > 0 };
}

/**
 * Test whether reading the writer's effect needs its final contribution.
 * @param reader - Equation consuming outputs or selectors.
 * @param writer - Equation that can influence them.
 * @param scopes - Array suffixes that can suppress each read path.
 * @param deferToDefaults - Whether a gate selecting a default affects its formula.
 * @param checksInitialType - Whether a type gate can change load protection.
 * @returns Whether the writer must precede the reader outside a loop.
 */
function reads(
  reader: Equation,
  writer: Equation,
  scopes: ReadonlyMap<string, readonly ArrayReadScope[]>,
  deferToDefaults: ((path: string) => boolean) | undefined,
  checksInitialType: ((path: string) => boolean) | undefined,
): boolean {
  if (writer.kind === 'flag') return false;
  if (reader.kind === 'flag' && readsTargetSelection(reader, writer))
    return true;
  if (readsAncestorStrategy(reader, writer)) return true;
  if (
    writer.changes.some((field) =>
      reader.reads.some((path, index) => {
        if (reader.kind === 'gate' && reader.rawConditionInputs.has(index))
          return false;
        return (
          atOrBelow(path, field.path) ||
          atOrBelow(field.path, path) ||
          scopes.get(path)?.some(
            ({ array, index }) =>
              field.path.startsWith(array + '/') &&
              Number(field.path.slice(array.length + 1).split('/', 1)[0]) >=
                index,
          )
        );
      }),
    )
  )
    return true;
  if (
    reader.kind === 'gate' &&
    [...reader.rawConditionInputs].some(([index, target]) => {
      const readsStored = reader.storedConditionInputs?.includes(index);
      return writer.kind === 'derived'
        ? !readsStored && atOrBelow(writer.field.path, target.path)
        : writer.branches.some((branch) =>
            branch.some((patch) => affectsRaw(patch, target.path, readsStored)),
          );
    })
  )
    return true;
  if (reader.kind !== 'derived') return false;
  if (writer.kind === 'derived')
    return (
      writer.field !== reader.field &&
      atOrBelow(writer.field.path, reader.field.path)
    );
  return writer.branches.some((branch) =>
    branch.some(
      (patch) =>
        affectsRaw(patch, reader.field.path) ||
        (patch.field === reader.field &&
          ((deferToDefaults?.(reader.field.path) &&
            patch.facets.defaultOrder !== undefined) ||
            (checksInitialType?.(reader.field.path) &&
              canChangeTypes(patch.field, patch.facets)))),
    ),
  );
}

/**
 * Order a flag after every declaration that can change the liveness or selection of a field it is declared for.
 * @param reader - Flag equation whose targets combine its result.
 * @param writer - Gate or formula that precedes it.
 * @returns Whether the writer admits, selects or reshapes a target or one of its ancestors.
 */
function readsTargetSelection(
  reader: Extract<Equation, { kind: 'flag' }>,
  writer: Exclude<Equation, { kind: 'flag' }>,
): boolean {
  return reader.targets.some(({ field: target }) =>
    writer.kind === 'gate'
      ? writer.branches.some((branch) =>
          branch.some(({ field }) => atOrBelow(field.path, target.path)),
        )
      : writer.field !== target && atOrBelow(writer.field.path, target.path),
  );
}

/**
 * Order a child rule after selections that can make its ancestor opaque.
 * @param reader - Rule attached to a field inside the potential boundary.
 * @param writer - Rule that selects the strategy or deciding row.
 * @returns Whether the reader's existence depends on the writer.
 */
function readsAncestorStrategy(reader: Equation, writer: Equation): boolean {
  const target =
    reader.kind === 'gate' ? reader.branches[0][0]?.field : reader.field;
  if (!target || writer.kind !== 'gate') return false;
  return writer.branches.some((branch) =>
    branch.some(
      ({ field, facets }) =>
        field !== target &&
        atOrBelow(field.path, target.path) &&
        (facets.strategyStatement !== undefined ||
          (!field.template.base.types &&
            facets.types !== undefined &&
            readNodeType(field.template.staticNodeTypes ?? []) === 'union')),
    ),
  );
}

/**
 * Partition a dependency graph using Tarjan's low-link traversal.
 * @param edges - The predecessors of every declaration by index.
 * @returns Strongly connected groups in DFS completion order.
 */
function stronglyConnected(edges: number[][]): number[][] {
  const index: number[] = [];
  const low: number[] = [];
  const stack: number[] = [];
  const active = new Set<number>();
  const result: number[][] = [];
  let next = 0;

  /**
   * Find one declaration's reachability and close any completed group.
   * @param member - Equation currently visited.
   */
  function visit(member: number): void {
    index[member] = low[member] = next++;
    stack.push(member);
    active.add(member);
    for (const edge of edges[member]) {
      if (index[edge] === undefined) {
        visit(edge);
        low[member] = Math.min(low[member], low[edge]);
      } else if (active.has(edge))
        low[member] = Math.min(low[member], index[edge]);
    }
    if (low[member] !== index[member]) return;
    const group: number[] = [];
    for (let edge = stack.pop(); edge !== undefined; edge = stack.pop()) {
      active.delete(edge);
      group.push(edge);
      if (edge === member) break;
    }
    result.push(group.sort((left, right) => left - right));
  }

  for (const member of edges.keys())
    if (index[member] === undefined) visit(member);
  return result;
}
