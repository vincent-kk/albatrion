import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { Equation } from '../../../../types/equation';
import { collectWriterReaders } from '../../equationDependencies/collectWriterReaders';
import type { EquationReadIndex } from '../../equationDependencies/equationReadIndex';
import type { alignRelationReaders } from './alignRelationReaders';
import type { LayoutRelation } from './layoutRelation';

/**
 * Replace the outgoing effects of changed writers and reconcile changed reader endpoints.
 * @param previous - Exact adjacency in the preceding layout
 * @param equations - Current writers in authoring order
 * @param alignment - Old and new coordinates and the changed bindings
 * @param index - Registration index with all edits installed
 * @param additions - Registrations affected by this layout's changes only
 * @param replacements - Current raw supplier replacement addresses
 * @param replaceAllWriters - Whether raw replacement evidence invalidates all writer expansions
 * @returns Both ordered directions of the current relation
 */
export function patchWriterRows(
  previous: LayoutRelation | undefined,
  equations: readonly Equation[],
  alignment: ReturnType<typeof alignRelationReaders>,
  index: EquationReadIndex,
  additions: EquationReadIndex,
  replacements: ReadonlySet<string>,
  replaceAllWriters: boolean,
) {
  const { ids, aligned, changed } = alignment;
  const byId = new Map(ids.map((id, ordinal) => [id, ordinal]));
  const currentByOld = new Map(aligned.map((old, ordinal) => [old, ordinal]));
  const reached = new Set(changed);
  const edges: number[][] = equations.map(() => []);
  const readers: (readonly number[])[] = [];
  let hasEdges = false;
  let hasSameTopology = previous !== undefined && previous.edges.length === equations.length;
  for (const [writer, equation] of equations.entries()) {
    const old = aligned[writer];
    const row = new Set<number>();
    const add = (id: number) => {
      const reader = byId.get(id);
      if (reader !== undefined) row.add(reader);
    };
    if (!previous || old === undefined || reached.has(writer) || replaceAllWriters) {
      collectWriterReaders(index, equation, ids[writer], replacements, add);
    } else {
      for (const oldReader of previous.readers[old]) {
        const reader = currentByOld.get(oldReader);
        if (reader !== undefined && !reached.has(reader)) row.add(reader);
      }
      if (reached.size > 0)
        collectWriterReaders(additions, equation, ids[writer], replacements, add);
    }
    const ordered = row.size ? [...row].sort((left, right) => left - right) : EMPTY_ARRAY;
    if (hasSameTopology) {
      const oldRow = previous?.readers[writer];
      hasSameTopology = old === writer && oldRow?.length === ordered.length &&
        ordered.every((reader, ordinal) => oldRow[ordinal] === reader);
    }
    readers.push(ordered);
    hasEdges ||= ordered.length > 0;
    for (const reader of ordered) edges[reader].push(writer);
  }
  if (hasSameTopology && previous) return { edges: previous.edges, readers: previous.readers };
  const predecessors = edges.map((row) => row.length ? row.slice() : EMPTY_ARRAY);
  return { edges: predecessors, readers: hasEdges ? readers : predecessors };
}
