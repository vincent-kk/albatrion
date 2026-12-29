import type { State } from '../../../../structures/state/types/state';
import type { Graph } from '../../../../structures/graph/types/graph';
import { markCreatedCells } from '../positions/markCreatedCells';
import { journalCall } from '../journal/journalCall';
import { readOccurrenceBinding } from '../../../../structures/state/utils/address/readOccurrenceBinding';
import { connectAnswers } from './instantiate/utils/connectAnswers';
import { followAnswer } from './instantiate/utils/followAnswer';
import type { PlaceAnswer } from '../../../../structures/graph/types/graphAdmission';
import { registerExternalReaders } from './instantiate/utils/registerExternalReaders';

import { mountCoordinateColumns } from './instantiate/utils/mountCoordinateColumns';
import { initializeOccurrences } from './instantiate/utils/initializeOccurrences';

/**
 * Allocate one instance of a template graph and reset every column of its occurrences, reusing a freed range when
 * one exists; the range take and the external-reader registrations are journaled so an abort undoes them.
 *
 * @param state - the mounted form; its columns grow or are overwritten for the new range.
 * @param graph - the template graph to instantiate.
 * @param enclosing - the enclosing instance's map, used to resolve `graph.externals`; null for the form itself.
 * @param up - the parent occurrence of the instance root (an array for an item, -1 for the form).
 * @param depth0 - the nesting depth of the instance root's parent level, added to each template depth.
 * @param heldRoot - A reserved property root already bound in its parent region.
 * @param answers - What the place answers, by question; needed where the template asks something (`Graph.answers`, `Graph.answerReads`).
 * @returns the instance map: local index to occurrence id, with externals after the template's own count.
 */
export function instantiate(
  state: State,
  graph: Graph,
  enclosing: number[] | null,
  up: number,
  depth0: number,
  heldRoot?: number,
  answers?: readonly PlaceAnswer[],
): number[] {
  // A range freed by an earlier operation's retirement is taken first; the take is undone on abort.
  const free = state.freeRanges.get(graph);
  const reused = free !== undefined && free.length > 0;
  const base = reused ? free.at(-1)! : state.stored.length;
  if (reused) {
    const place = free.length - 1;
    journalCall(state, () => {
      free[place] = base;
    });
    free.pop();
  }
  const templateCount = graph.count;
  const map = new Array<number>(templateCount + graph.externals.length);
  const prefix = heldRoot === undefined ? 0 : 1;
  if (heldRoot !== undefined) map[0] = heldRoot;
  for (let index = prefix; index < templateCount; index++) map[index] = base + index - prefix;
  for (let externalIndex = 0; externalIndex < graph.externals.length; externalIndex++)
    if (graph.externals[externalIndex] >= 0) map[templateCount + externalIndex] = graph.rootExternals?.get(externalIndex) ?? enclosing![graph.externals[externalIndex]];
  if (enclosing !== null) mountCoordinateColumns(state, graph, map, prefix);
  initializeOccurrences(state, graph, map, prefix, up, depth0, reused);
  if (graph.answers) connectAnswers(state, graph, map, enclosing!, answers!);
  for (const [external, question] of graph.answerReads ?? [])
    map[templateCount + external] = followAnswer(enclosing!, answers![question]);
  for (const [external, binding] of graph.recursiveReads ?? [])
    map[templateCount + external] = readOccurrenceBinding(state, map, binding).anchor;
  // A position cell is created unbound; its first rebind, at the next flush, queues it.
  markCreatedCells(state, graph, map);
  registerExternalReaders(state, graph, map);
  return map;
}
